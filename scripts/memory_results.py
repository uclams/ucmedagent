"""Independently regrade both trial arms and publish only a complete paired result."""
import csv
import io
import json
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from statistics import median

import numpy as np

from scripts.memory_experiment import (ARMS, MODELS, PRIVATE, REPS, ROOT, SEED, STUDY,
                                      bank_for, checked_plan, digest, jobs, read, run_file,
                                      save, system_prompt, tasks, verify_receipt)
from scripts.study_results import NEON_MEDIUM
from ucla.agent_loop import FHIR_API_BASE, build_prompt
from ucla.refsol_loader import grade, refsol, results_from_history, ucla_graders

LABEL = {"gpt-6.2-sol": "Sol 6.2 medium", "gpt-6.2-astra": "Astra 6.2 medium"}
SPLITS = {"all": "All held-out tasks", "new_patient": "Step 1", "reworded": "Step 2", "novel": "Step 3"}


def paired_summary(rows):
    clusters = defaultdict(lambda: [0, 0])
    base = improved = worsened = 0
    for row in rows:
        a, b = row["baseline"], row["memory"]
        base += a
        improved += b and not a
        worsened += a and not b
        clusters[row["patient"]][0] += 1
        clusters[row["patient"]][1] += int(b) - int(a)
    counts, gains = np.array([clusters[p] for p in sorted(clusters)], dtype=float).T
    rng = np.random.default_rng(SEED)
    draws = rng.integers(len(counts), size=(10000, len(counts)))
    ci = np.quantile(100 * gains[draws].sum(axis=1) / counts[draws].sum(axis=1), [0.025, 0.975])
    return dict(n=len(rows), tasks=len({r["task"] for r in rows}), patients=len(clusters), baseline=base,
                memory=base + improved - worsened, improved=improved, worsened=worsened,
                delta_pp=round(100*(improved-worsened)/len(rows), 2), ci_pp=[round(float(x), 2) for x in ci])


def usage_summary(usage):
    return {"turns": len(usage), "input_tokens": sum(s["usage"]["inputTokens"] for s in usage),
            "output_tokens": sum(s["usage"]["outputTokens"] for s in usage),
            "api_estimate_usd": round(sum(s["api_estimate_usd"] for s in usage), 4)}


def audit(cases, plan, banks):
    bank_hashes = {m: digest(b) for m, b in banks.items()}
    plan_hash = digest(plan)
    if read(PRIVATE / "frozen.json") != dict(plan_hash=plan_hash, bank_hashes=bank_hashes):
        raise ValueError("Evaluation freeze does not match the banks")
    verify_receipt(plan, banks)
    refsol()
    ucla_graders()
    schedule = jobs(plan)
    if set(PRIVATE.glob("*/evaluation/*/*.json")) != {run_file(*j) for j in schedule}:
        raise ValueError("Incomplete or unexpected evaluation files; the report was not replaced")

    def regrade(job):
        model, tid, rep, arm = job
        c = cases[tid]
        r = read(run_file(*job))
        meta = dict(study=STUDY, plan_hash=plan_hash, bank_hash=bank_hashes[model],
                    arm=arm, prompt_hash=digest(system_prompt(arm, banks[model])))
        if ((r["model"], r["task_id"], r["run"], r["model_params"]["effort"]) != (model, tid, rep, "medium")
                or r["experiment"] != meta or r["split"] != c["split"]
                or r["history"][0] != dict(role="user", content=build_prompt(c))
                or r["status"] in ("model_error", "task_error") or not isinstance(r["correct"], bool)):
            raise ValueError(f"Stored run does not match protocol: {job}")
        fresh = grade(c, results_from_history(r["history"], r["result"], r["status"]), FHIR_API_BASE)
        exception = "grader exception:" in fresh["grader_log"].lower()
        if fresh["correct"] != r["correct"] or exception != ("grader exception:" in r["grader_log"].lower()):
            raise ValueError(f"Independent grade differs: {job}")
        return job, dict(correct=r["correct"], elapsed=r["end_to_end_s"],
                         usage=[s["meta"] for s in r["steps"] if s.get("meta")],
                         finished_at=r["finished_at"], exception=exception)

    with ThreadPoolExecutor(max_workers=4) as pool:
        checked = dict(pool.map(regrade, schedule))
    exceptions = {t for (_, t, _, _), r in checked.items() if r["exception"]}
    if exceptions:
        with (ROOT / "outputs/runs/reference.jsonl").open() as f:
            for line in f:
                r = json.loads(line)
                tid = r["task_id"]
                if tid in exceptions:
                    g = grade(cases[tid], results_from_history(r["history"], r["result"], r["status"]), FHIR_API_BASE)
                    if not g["correct"]:
                        raise ValueError("Reference control failed during independent audit: " + tid)
                    exceptions.remove(tid)
        if exceptions:
            raise ValueError("Missing reference controls for grader exceptions")
    return checked


def save_hosted_memory(summary, public_rows):
    """Publish the primary experiment and verified replications as one score-only export."""
    metrics = ROOT / "outputs/metrics"
    expected = {(tid, split, rep) for m, tid, split, rep, _, _ in public_rows[1:] if m == summary["primary"]}
    cases = tasks()
    models = dict(summary["models"])
    finished_at = summary["finished_at"]
    pairs = list(public_rows)
    boolean = {"true": True, "false": False}
    for name, key in (("neon_medium", NEON_MEDIUM), ("opus", "opus-5.5-cc"), ("haiku", "haiku-5.5-cc"),
                      ("openrouter", "llama-3.3-70b"), ("openrouter", "gemma-4-26b")):
        report = read(metrics / f"memory_study_{name}.json")
        if report.get("plan_hash", report.get("plan_sha256")) != summary["plan_hash"]:
            raise ValueError(f"Held-out plan differs for {key}")
        model = report["models"][key] if name == "openrouter" else report
        if name != "openrouter" and model["model"] != key:
            raise ValueError(f"Unexpected model in {name} replication")
        finished_at = max(finished_at, report.get("finished_at", finished_at))
        seen, observations = set(), []
        with (metrics / f"memory_pairs_{name}.csv").open() as handle:
            for row in csv.DictReader(handle):
                if row["model"] != key:
                    if name != "openrouter":
                        raise ValueError(f"Unexpected model in {name} pair export")
                    continue
                tid = row["task"] if name == "openrouter" else row["task_id"]
                split, rep = row["split"], int(row["repetition"])
                pair = tid, split, rep
                if pair not in expected or pair in seen:
                    raise ValueError(f"Unexpected {key} pair {pair}")
                seen.add(pair)
                a, b = (boolean[row[f]] for f in (("baseline", "memory") if name == "openrouter"
                                                else ("baseline_correct", "memory_correct")))
                observations.append(dict(task=tid, patient=cases[tid]["eval_MRN"], split=split, baseline=a, memory=b))
                pairs.append([key, tid, split, rep, a, b])
        if seen != expected or name != "openrouter" and report["verified"] != len(seen) * 2:
            raise ValueError(f"Missing held-out pairs for {key}")
        for split in SPLITS:
            rows = [r for r in observations if split == "all" or r["split"] == split]
            if paired_summary(rows) != model["strata"][split]:
                raise ValueError(f"{key} paired summary differs from exported scores for {split}")
        models[key] = dict(label=model["label"], strata=model["strata"], training={"lessons": model["lessons"]})
    hosted = dict(summary, models=models, verified=2 * (len(pairs) - 1), finished_at=finished_at)
    save(ROOT / "webapp/src/data/memory-study.json", hosted)
    save(ROOT / "webapp/src/data/memory-pairs.json", pairs)


def save_report(summary, public_rows):
    output = ROOT / "outputs/metrics"
    save_hosted_memory(summary, public_rows)
    buf = io.StringIO()
    csv.writer(buf, lineterminator="\n").writerows(
        [[str(x).lower() if isinstance(x, bool) else x for x in row] for row in public_rows])
    (output / "memory_pairs.csv").write_text(buf.getvalue())
    md = ["# Memory on held-out UCLA tasks", "",
          "Paired prospective evaluation of cross-task lessons learned from prior failures. All held-out runs were independently regraded.",
          "", "[Frozen protocol](../../paper/memory_protocol.md) · [Matched outcomes](memory_pairs.csv)", "",
          f"Training used {summary['training_tasks']} tasks on {summary['training_patients']} target patients. "
          f"Evaluation used {summary['held_out_tasks']} tasks on {summary['held_out_patients']} other target patients, three repetitions per arm.",
          "", "| Model | Cohort | Without memory | With memory | Difference (95% paired interval), pp | Improved / worsened |",
          "|---|---|---:|---:|---:|---:|"]
    for m in summary["models"].values():
        for split, g in m["strata"].items():
            md.append(f"| {m['label']} | {SPLITS[split]} | {g['baseline']}/{g['n']} | {g['memory']}/{g['n']} "
                      f"| {g['delta_pp']:+.1f} ({g['ci_pp'][0]:+.1f} to {g['ci_pp'][1]:+.1f}) | {g['improved']} / {g['worsened']} |")
    md += ["", "Intervals resample target patients with both arms and all repetitions together. Step-specific results are descriptive.",
           "Strict pass rates measure agreement with the frozen answer key. Results apply to these models, effort settings, tasks and frozen lessons.", "",
           "| Model | Lessons | Arm | Median end-to-end seconds | Input tokens | Output tokens | API-equivalent USD | Grader exceptions |",
           "|---|---:|---|---:|---:|---:|---:|---:|"]
    for m in summary["models"].values():
        for arm, s in m["arms"].items():
            md.append(f"| {m['label']} | {0 if arm=='baseline' else m['training']['lessons']} | {arm} | {s['median_s']:.1f} "
                      f"| {s['input_tokens']:,} | {s['output_tokens']:,} | {s['api_estimate_usd']:.2f} | {s['grader_exceptions']} |")
        t = m["training"]
        md.append(f"| {m['label']} | {t['lessons']} | lesson generation | — | {t['input_tokens']:,} | {t['output_tokens']:,} | {t['api_estimate_usd']:.2f} | — |")
    md += ["", "All model calls used the existing Codex subscription. Estimated API costs use recorded token and cache counts.",
           f"Verification covered {summary['verified']} held-out trajectories. The two banks were frozen before evaluation. Human ratings were excluded from training and scoring."]
    md.append("")
    for m in summary["models"].values():
        md.append(f"- {m['label']} had {m['interrupted_attempts']} interrupted evaluation attempts, "
                  f"additional API equivalent USD {m['interrupted_usage']['api_estimate_usd']:.4f}.")
    (output / "memory_study.md").write_text("\n".join(md)+"\n")


def main():
    cases = tasks()
    plan = checked_plan(cases)
    banks = {model: bank_for(model, plan) for model in MODELS}
    checked = audit(cases, plan, banks)
    summary = dict(study=STUDY, plan_hash=digest(plan), primary=MODELS[0], repetitions=len(REPS),
                   training_tasks=len(plan["training"]), held_out_tasks=len(plan["held_out"]),
                   training_patients=plan["training_patients"], held_out_patients=plan["held_out_patients"],
                   verified=len(checked), bootstrap_draws=10000, models={},
                   finished_at=datetime.fromtimestamp(max(r["finished_at"] for r in checked.values()), timezone.utc).isoformat(timespec="seconds"))
    public_rows = [["model", "task_id", "split", "repetition", "baseline_correct", "memory_correct"]]
    for model, bank in banks.items():
        rows, arms = [], {}
        for tid in sorted(plan["held_out"]):
            for rep in REPS:
                outcomes = {a: checked[model, tid, rep, a]["correct"] for a in ARMS}
                rows.append(dict(task=tid, patient=cases[tid]["eval_MRN"], split=cases[tid]["split"], **outcomes))
                public_rows.append([model, tid, cases[tid]["split"], rep, outcomes["baseline"], outcomes["memory"]])
        for arm in ARMS:
            attempts = [v for (m, _, _, a), v in checked.items() if m == model and a == arm]
            turns = [s for rec in attempts for s in rec["usage"]]
            arms[arm] = dict(**usage_summary(turns), median_s=round(median(r["elapsed"] for r in attempts), 2),
                             grader_exceptions=sum(r["exception"] for r in attempts))
        training_usage = [s for p in (PRIVATE / model / "lessons").glob("*.json") for s in read(p)["usage"]]
        interruptions = [read(p) for p in (PRIVATE / model / "attempts").glob("*.json")]
        results = {key: paired_summary(rows if key == "all" else [r for r in rows if r["split"] == key]) for key in SPLITS}
        summary["models"][model] = dict(label=LABEL[model], strata=results, arms=arms,
                                       training=dict(**usage_summary(training_usage), lessons=len(bank["lessons"]),
                                                     failed_training_cases=len(bank["sources"]), bank_sha256=digest(bank)),
                                       interrupted_attempts=len(interruptions),
                                       interrupted_usage=usage_summary([s for a in interruptions for s in a["usage"]]))
    save_report(summary, public_rows)
    print(len(checked), "verified trajectories;", len(public_rows)-1, "matched pairs")


if __name__ == "__main__":
    main()
