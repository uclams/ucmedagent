"""Independently regrade all held-out pairs and reconcile the bill before publishing aggregates."""
import csv
import io
import json
import math
from collections import Counter
from datetime import datetime, timezone
from decimal import Decimal
from statistics import median

from scripts.memory_experiment import ARMS, REPS, ROOT, digest, read, save
from scripts.memory_openrouter import (CONFIG, MODELS, PRIVATE, STUDY, conditions, frozen_banks, jobs,
                                      run_file, score, validate_run)
from scripts.memory_results import SPLITS, paired_summary
from scripts.memory_router_client import BUDGET, LIMITS, nanodollars
from ucla.refsol_loader import refsol, ucla_graders


def verify_reference_controls(cases):
    verified = set()
    with (ROOT / "outputs/runs/reference.jsonl").open() as fh:
        for line in fh:
            row = json.loads(line)
            tid = row["task_id"]
            if tid not in cases:
                continue
            if tid in verified or not score(cases[tid], row["history"], row["result"], row["status"])["correct"]:
                raise ValueError(f"Duplicate or failing UCLA reference control: {tid}")
            verified.add(tid)
    if verified != set(cases):
        raise ValueError("Missing UCLA reference controls")
    return len(verified)


def report(cases, plan, ledger):
    banks = frozen_banks(plan)
    settings = conditions(plan, banks)
    expected = set(jobs(plan))
    expected_paths = {run_file(*j) for j in expected}
    actual_paths = set(PRIVATE.glob("*/evaluation/*/*.json"))
    if actual_paths != expected_paths:
        raise ValueError(f"Coverage differs: {len(expected_paths-actual_paths)} missing, {len(actual_paths-expected_paths)} extra")
    refsol()
    ucla_graders()
    controls = verify_reference_controls(cases)
    models, public = {}, []
    grand_total = Decimal(0)
    for model in MODELS:
        pairs = []
        usage = {a: [] for a in ARMS}
        checked = {}
        for job in sorted(j for j in expected if j[0] == model):
            _, tid, rep, arm = job
            row = read(run_file(*job))
            validate_run(row, job, cases[tid], settings[model, arm][1])
            fresh = score(cases[tid], row["history"], row["result"], row["status"])
            if fresh["correct"] != row["correct"] or ("grader exception:" in fresh["grader_log"]) != ("grader exception:" in row["grader_log"]):
                raise ValueError(f"Independent grading disagreed for {job}")
            # Every successful model turn must match its own paid generation in the ledger.
            for step in row["steps"]:
                if step.get("model_error"):
                    continue
                meta = step["meta"]
                if meta["model"] != row["model"] or not meta["generation"]:
                    raise ValueError(f"Provider model or generation ID differs for {job}")
                match = ledger.db.execute("""SELECT amount, provider FROM calls WHERE job=? AND state='done' AND generation=?""",
                                          (f"{model}/{tid}/{rep}/{arm}", meta["generation"])).fetchall()
                if match != [(nanodollars(step["cost_usd"]), meta["provider"])]:
                    raise ValueError(f"Run receipt mismatch for {job}")
            checked[tid, rep, arm] = row["correct"]
            usage[arm].append(row)
        for tid in sorted(plan["held_out"]):
            for rep in REPS:
                r = dict(task=tid, split=cases[tid]["split"], baseline=checked[tid, rep, "baseline"],
                         memory=checked[tid, rep, "memory"])
                pairs.append(dict(**r, patient=cases[tid]["eval_MRN"]))
                public.append(dict(model=model, repetition=rep, **r))
        stats = {split: paired_summary(pairs if split == "all" else [r for r in pairs if r["split"] == split])
                 for split in SPLITS}
        arms = {}
        for arm, rows in usage.items():
            durations = sorted(r["end_to_end_s"] for r in rows)
            longest = max((step for r in rows for step in r["steps"]), key=lambda step: step["completion_tokens"])
            arms[arm] = dict(n=len(rows), median_s=round(median(durations), 2),
                             p95_s=round(durations[math.ceil(len(rows)*0.95)-1], 2), max_s=round(durations[-1], 2),
                             max_response_tokens=longest["completion_tokens"], max_response_billed_usd=longest["cost_usd"],
                             input_tokens=sum(r["totals"]["prompt_tokens"] for r in rows),
                             output_tokens=sum(r["totals"]["completion_tokens"] for r in rows),
                             statuses=dict(Counter(r["status"] for r in rows)),
                             grader_exceptions=sum("grader exception:" in r["grader_log"].lower() for r in rows),
                             outside_chart_reads=sum("outside the study FHIR service" in (s.get("env_response") or "")
                                                     for r in rows for s in r["steps"]))
        costs = {}
        for phase in ("learn", *ARMS):
            # Use provider-reported decimals. The budget ledger rounds reservations up.
            charges = ledger.db.execute("""SELECT json_extract(answer,'$[1].cost_usd'), amount FROM calls
                   WHERE model=? AND phase=? AND state IN ('done','error')""", (model, phase)).fetchall()
            charge = sum((Decimal(str(value)) if value is not None else Decimal(amount) / 10**9
                          for value, amount in charges), Decimal(0))
            grand_total += charge
            completed, inputs, outputs = ledger.db.execute("""SELECT count(*),
                coalesce(sum(json_extract(answer,'$[1].prompt_tokens')),0),
                coalesce(sum(json_extract(answer,'$[1].completion_tokens')),0)
                FROM calls WHERE state='done' AND model=? AND phase=?""", (model,phase)).fetchone()
            costs[phase] = dict(attempts=len(charges), completions=completed, input_tokens=inputs,
                output_tokens=outputs, billed_usd=float(charge),
                providers=dict(ledger.db.execute("""SELECT provider,count(*) FROM calls WHERE state='done' AND
                         model=? AND phase=? GROUP BY provider""", (model, phase))))
        _, input_limit, output_limit = LIMITS[model]
        models[model] = dict(label=CONFIG[model]["label"], openrouter_model=CONFIG[model]["openrouter_id"],
                             parameters=CONFIG[model]["params"], max_price_usd_per_million=dict(input=input_limit, output=output_limit),
                             bank_sha256=digest(banks[model]),
                             lessons=len(banks[model]["lessons"]), eligible_failures=len(banks[model]["sources"]),
                             verified=sum(map(len, usage.values())), strata=stats, arms=arms, billing=costs,
                             finished_at=datetime.fromtimestamp(max(r["finished_at"] for rows in usage.values() for r in rows),
                                                                timezone.utc).isoformat(timespec="seconds"),
                             billed_usd=round(sum(p["billed_usd"] for p in costs.values()), 9),
                             interrupted_attempts=len(list((PRIVATE / model / "attempts").glob("*.json"))))
    unknown = ledger.db.execute("SELECT state,count(*) FROM calls WHERE state NOT IN ('done','error') GROUP BY state").fetchall()
    if unknown:
        raise ValueError(f"Reconcile unconfirmed requests before publishing the bill: {unknown}")
    completions, distinct = ledger.db.execute(
        "SELECT count(*), count(DISTINCT generation) FROM calls WHERE state='done'").fetchone()
    if completions != distinct:
        raise ValueError("Separate OpenRouter completions reused or omitted a generation ID")
    amount = ledger.db.execute("SELECT sum(amount) FROM calls").fetchone()[0]
    if amount > BUDGET:
        raise ValueError("Aggregate charge exceeded predeclared spend")
    total = float(grand_total)
    summary = dict(study=STUDY, plan_sha256=digest(plan), training_tasks=len(plan["training"]),
                   training_patients=plan["training_patients"], held_out_tasks=len(plan["held_out"]),
                   held_out_patients=plan["held_out_patients"], repetitions=list(REPS),
                   regraded=sum(s["verified"] for s in models.values()), reference_controls_passed=controls,
                   distinct_generations=distinct,
                   billed_usd=total, budget_usd=BUDGET/1e9, models=models)
    out = ROOT / "outputs/metrics"
    save(out / "memory_study_openrouter.json", summary)
    buf = io.StringIO(newline="")
    writer = csv.DictWriter(buf, fieldnames=["model", "task", "repetition", "split", "baseline", "memory"], lineterminator="\n")
    writer.writeheader()
    for row in public:
        writer.writerow({**row, "baseline": str(row["baseline"]).lower(), "memory": str(row["memory"]).lower()})
    (out / "memory_pairs_openrouter.csv").write_text(buf.getvalue())
    md = ["# Learning from mistakes on the UCLA benchmark", "",
          "Llama 3.3 70B Instruct and Gemma 4 26B A4B each generated lessons from their own archived training failures. "
          "Both had three fresh attempts per condition on 83 held-out tasks across 69 patients. The training set contained 42 tasks on 34 different patients.",
          "", "| Model | Without lessons | With lessons | Change in percentage points (95% CI) | Improved / worsened pairs | Actual charge |",
          "|---|---:|---:|---:|---:|---:|"]
    for model, s in models.items():
        a = s["strata"]["all"]
        rates = [f"{a[k]}/{a['n']} ({100*a[k]/a['n']:.1f}%)" for k in ARMS]
        md.append(f"| {s['label']} | {rates[0]} | {rates[1]} | {a['delta_pp']:+.1f} ({a['ci_pp'][0]:+.2f} to {a['ci_pp'][1]:+.2f}) | "
                  f"{a['improved']} / {a['worsened']} | ${s['billed_usd']:.4f} |")
    md += ["", f"OpenRouter billed ${total:.4f} including lesson generation and both arms. All {summary['regraded']} trajectories "
           f"were regraded independently with the frozen strict scorer. All {controls} UCLA reference answers passed the same scorer. "
           "The matched intervals resample patients with their tasks and repetitions together "
           "(10,000 draws). Scores measure benchmark performance on this held-out cohort.", "",
           "## Results by step", "", "| Model | UCLA step | Without lessons | With lessons | Difference (pp) |",
           "|---|---|---:|---:|---:|"]
    for model, s in models.items():
        for step in ("new_patient","reworded","novel"):
            a = s["strata"][step]
            md.append(f"| {s['label']} | {SPLITS[step]} | {a['baseline']}/{a['n']} | {a['memory']}/{a['n']} | {a['delta_pp']:+.1f} |")
    md += ["", "## Lesson generation, latency and spending", "",
           "| Model | Lessons / eligible failures | Lesson charge | Without lessons | With lessons | Median seconds per run, without / with lessons | Longest run in minutes, without / with lessons |",
           "|---|---:|---:|---:|---:|---:|---:|"]
    for m,s in models.items():
        b = s["billing"]
        md.append(f"| {s['label']} | {s['lessons']}/{s['eligible_failures']} | ${b['learn']['billed_usd']:.4f} | "
                  f"${b['baseline']['billed_usd']:.4f} | ${b['memory']['billed_usd']:.4f} | "
                  f"{s['arms']['baseline']['median_s']:.2f} / {s['arms']['memory']['median_s']:.2f} | "
                  f"{s['arms']['baseline']['max_s']/60:.1f} / {s['arms']['memory']['max_s']/60:.1f} |")
    for s in models.values():
        a = s["arms"]["memory"]
        if a["statuses"].get("agent_context_limit"):
            md.extend(["", f"{s['label']} reached the context limit in {a['statuses']['agent_context_limit']} "
                       f"memory-arm run. Its longest response in that arm contained {a['max_response_tokens']:,} "
                       f"output tokens. OpenRouter reported a charge of ${a['max_response_billed_usd']:.4f} for that response."])
    exceptions = [(s["label"], s["arms"]["baseline"]["grader_exceptions"], s["arms"]["memory"]["grader_exceptions"])
                  for s in models.values()]
    if any(a + b for _, a, b in exceptions):
        counts = ", ".join(f"{label} {a} without lessons and {b} with lessons" for label, a, b in exceptions)
        md.extend(["", f"The frozen scorer counted grader exceptions as failures ({counts}). "
                   "The independent regrade checked the exception status as well as the pass/fail outcome."])
    md += ["", "## Tool-protocol failures", "",
           "An unrecognized action ends the run before the agent can submit a final answer. "
           "This outcome contributes to the strict benchmark score.", "",
           "| Model | Runs ending on an unrecognized action, without lessons | With lessons |",
           "|---|---:|---:|"]
    for s in models.values():
        a, b = (s["arms"][arm] for arm in ARMS)
        md.append(f"| {s['label']} | {a['statuses'].get('agent_invalid_action', 0)}/{a['n']} | "
                  f"{b['statuses'].get('agent_invalid_action', 0)}/{b['n']} |")
    md += ["", "Both arms used the same OpenRouter model ID, temperature zero, price filters, case prompt, local FHIR chart and eight-round tool loop. "
           "The treatment received the frozen lessons in a system message. OpenRouter selected eligible providers per request, "
           "and each provider applied its default output-token limit. "
           "The receipt totals include all billed requests. Raw prompts and trajectories stay in the restricted experiment archive. "
           "All scores here are automatic. The experiment adds zero clinician grading or harm-review assignments.", "",
           "[Protocol](../../paper/memory_protocol.md) · [Paired scores](memory_pairs_openrouter.csv) · "
           "[Token counts, provider mix and billing by arm](memory_study_openrouter.json) · "
           "[Frozen bank fingerprints](../../ucla/experiments/ucla-memory-v1-openrouter-banks.json)", ""]
    (out / "memory_study_openrouter.md").write_text("\n".join(md))
    print(f"Independent grades verified: {summary['regraded']}. OpenRouter billed USD {total:.6f}.", flush=True)
