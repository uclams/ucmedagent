"""Replicate the UCLA memory experiment (paper/memory_protocol.md) on a Claude model through Claude Code.

Models: opus-5.5-cc (default) or haiku-5.5-cc, chosen with --model. Each has its own study folder and report.

Same frozen patient split (ucla/experiments/ucla-memory-v1.json), lesson-selection rule, trainer instruction, lesson
checks, three new repetitions per arm and paired patient bootstrap as the Sol/Astra study. Differences, by design:
  - Model and path: Opus 5.5, effort high, Claude Code CLI on the Claude plan (the opus-5.5-cc configuration).
  - Training failures come from outputs/runs/opus-5.5-cc.jsonl (latest non-error attempt per task and run).
  - Baseline arm has no system prompt, as in the opus-5.5-cc runs; the memory arm's system prompt is only the
    <memory> block. (Codex runs add a one-line base instruction to both arms.)
This is a separate study with its own files; the frozen Sol/Astra study is read, never written.

  python -m scripts.memory_opus learn --model haiku-5.5-cc            # write and freeze the lesson bank
  python -m scripts.memory_opus run --model haiku-5.5-cc --workers 3  # 83 held-out tasks x 3 reps x 2 arms = 498 runs (resumable)
  python -m scripts.memory_opus report --model haiku-5.5-cc           # regrade, write outputs/metrics/memory_study_haiku.md
"""
import argparse
import csv
import concurrent.futures
import fcntl
import json
import os
import random
import re
import time
from collections import Counter, defaultdict
from dataclasses import asdict
from datetime import datetime, timezone
from statistics import median

from scripts.memory_experiment import REPS, ROOT, SEED, TRAINER, checked_plan, digest, lesson_ok, read, save, tasks
from scripts.memory_results import paired_summary
from ucla.agent_loop import FHIR_API_BASE, PLAN_STOP, ClaudeCodeClient, build_prompt, run_case
from ucla.refsol_loader import grade, results_from_history

ARMS = ("baseline", "memory")
MODELS_JSON = json.loads((ROOT / "ucla/models.json").read_text())
SHORT = {"opus-5.5-cc": "opus", "haiku-5.5-cc": "haiku"}
MODEL_KEY = "opus-5.5-cc"  # set by --model in main()
STUDY = PRIVATE = RECEIPT = M = None


def configure(key):
    """Point the module at one model's study files. Opus keeps its original names."""
    global MODEL_KEY, STUDY, PRIVATE, RECEIPT, M
    MODEL_KEY, M = key, MODELS_JSON[key]
    STUDY = f"ucla-memory-v1-{SHORT[key]}"
    PRIVATE = ROOT / "outputs/raw" / STUDY
    RECEIPT = ROOT / "ucla/experiments" / (STUDY + "-bank.json")
SPLITS = {"all": "All held-out tasks", "new_patient": "Step 1", "reworded": "Step 2", "novel": "Step 3"}


def client(system_prompt=""):
    return ClaudeCodeClient(M["model_id"], M["params"], M["price_per_mtok"], system_prompt=system_prompt)


def archived_runs():
    best = {}
    for line in (ROOT / "outputs/runs" / (MODEL_KEY + ".jsonl")).read_text().splitlines():
        if line.strip():
            r = json.loads(line)
            if r["status"] != "model_error":
                best[r["task_id"], r["run"]] = r
    return best


def failure_examples(cases, plan):
    """Same rule as memory_experiment.failure_examples: seeded task order, up to five failed tasks per type,
    the earliest strictly failed repetition, no infrastructure failures or grader exceptions."""
    runs, examples, by_type = archived_runs(), {}, Counter()
    for tid in sorted(plan["training"], key=lambda t: digest([SEED, t])):
        case = cases[tid]
        if by_type[case["base_type"]] >= plan["max_failed_tasks_per_type"]:
            continue
        for rep in REPS:
            rec = runs[tid, rep]
            if rec["history"][0]["content"] != build_prompt(case) or not isinstance(rec["correct"], bool):
                raise ValueError(f"Archived training run differs for {tid}/{rep}")
            if rec["correct"] or rec["status"] in ("task_error", "model_error") or "grader exception:" in rec["grader_log"].lower():
                continue
            examples[tid] = dict(rep=rep, task=case["instruction"], context=case["context"],
                                 actions=[s["model_output"] for s in rec["steps"]], final=rec["result"], status=rec["status"])
            by_type[case["base_type"]] += 1
            break
    for line in (ROOT / "outputs/runs/reference.jsonl").open():
        rec = json.loads(line)
        if rec["task_id"] in examples:
            if not rec["correct"] or "expected" in examples[rec["task_id"]]:
                raise ValueError("Unverified or duplicate training reference")
            examples[rec["task_id"]]["expected"] = {k: rec["expected"][k] for k in ("finish", "posts")}
    if not examples or any("expected" not in e for e in examples.values()):
        raise ValueError("Missing failed training examples or reference responses")
    return examples


def generate_lesson(tid, example, plan_hash):
    path = PRIVATE / "lessons" / (tid + ".json")
    prov = dict(task=tid, repetition=example["rep"], model=MODEL_KEY, plan_hash=plan_hash,
                evidence_hash=digest(example), trainer_hash=digest(TRAINER))
    if path.exists():
        prev = read(path)
        if any(prev.get(k) != v for k, v in prov.items()):
            raise ValueError("Training example or lesson instructions changed after selection")
        return prev
    packet = re.sub(r"\bS\d{7}\b", "[patient]", json.dumps(example, ensure_ascii=False))
    usage, proposal = [], None
    for attempt in range(2):
        prompt = packet + ("\nReturn only the required JSON. Remove all identifiers and numeric literals." if attempt else "")
        c = client(TRAINER)
        try:
            text, u = c.chat([dict(role="user", content=prompt)])
        finally:
            c.close()
        usage.append({k: u[k] for k in ("prompt_tokens", "completion_tokens", "cost_usd", "latency_s")})
        m = re.search(r"\{.*\}", text, re.S)  # tolerate a code fence around the JSON
        try:
            proposal = json.loads(m.group(0)).get("lesson") if m else None
        except (ValueError, AttributeError):
            proposal = None
        if lesson_ok(proposal):
            break
    result = dict(**prov, lesson=proposal.strip() if lesson_ok(proposal) else None, usage=usage)
    save(path, result)
    return result


def learn(cases, plan, workers):
    examples = failure_examples(cases, plan)
    ph = digest(plan)
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        entries = list(pool.map(lambda kv: generate_lesson(kv[0], kv[1], ph), sorted(examples.items())))
    lessons = list(dict.fromkeys(e["lesson"] for e in entries if e["lesson"]))
    if not lessons:
        raise ValueError("No usable lessons")
    bank = dict(model=MODEL_KEY, plan_hash=ph, trainer_hash=digest(TRAINER),
                sources=[{k: e[k] for k in ("task", "repetition", "evidence_hash", "lesson")} for e in entries], lessons=lessons)
    path = PRIVATE / "bank.json"
    if path.exists() and read(path) != bank:
        raise ValueError("An existing frozen memory bank differs")
    save(path, bank)
    receipt = dict(study=STUDY, plan_hash=ph, model=MODEL_KEY, bank_sha256=digest(bank), lessons=len(lessons),
                   examples=[[s["task"], s["repetition"]] for s in bank["sources"]])
    if RECEIPT.exists() and read(RECEIPT) != receipt:
        raise ValueError("Bank differs from the pre-evaluation receipt")
    save(RECEIPT, receipt)
    print(f"{len(lessons)} lessons from {len(entries)} failed training cases; SHA-256 {digest(bank)}", flush=True)


def frozen_bank(plan):
    bank = read(PRIVATE / "bank.json")
    if (bank["plan_hash"] != digest(plan) or bank["trainer_hash"] != digest(TRAINER) or not bank["lessons"]
            or not all(lesson_ok(x) for x in bank["lessons"]) or any(s["task"] not in plan["training"] for s in bank["sources"])
            or read(RECEIPT)["bank_sha256"] != digest(bank)):
        raise ValueError("Memory bank provenance differs")
    return bank


def system_prompt(arm, bank):
    return "" if arm == "baseline" else "<memory>\n" + "\n".join("- " + x for x in bank["lessons"]) + "\n</memory>"


def jobs(plan):
    pairs = [(tid, rep) for tid in plan["held_out"] for rep in REPS]
    rng = random.Random(SEED)
    rng.shuffle(pairs)
    work = []
    for tid, rep in pairs:
        arms = list(ARMS)
        rng.shuffle(arms)
        work += [(tid, rep, a) for a in arms]
    return work


def run_file(tid, rep, arm):
    return PRIVATE / "evaluation" / arm / f"{tid}.{rep}.json"


def run_all(cases, plan, workers):
    bank = frozen_bank(plan)
    prompts = {a: system_prompt(a, bank) for a in ARMS}
    meta_for = lambda arm: dict(study=STUDY, plan_hash=digest(plan), bank_hash=digest(bank), arm=arm, prompt_hash=digest(prompts[arm]))

    def one(job):
        tid, rep, arm = job
        target = run_file(*job)
        if target.exists():
            rec = read(target)
            if rec.get("experiment") != meta_for(arm) or (rec["task_id"], rec["run"]) != (tid, rep):
                raise ValueError(f"Stored evaluation conflicts with this experiment: {job}")
            return "kept"
        if PLAN_STOP.is_set():
            return "skipped"
        start, c = time.time(), client(prompts[arm])
        try:
            tr = run_case(cases[tid], c, rep)
        finally:
            c.close()
        if tr.status in ("model_error", "task_error"):  # infrastructure: keep separately, retry on resume
            save(PRIVATE / "attempts" / f"{tid}.{rep}.{arm}.{time.time_ns()}.json", dict(**meta_for(arm), **asdict(tr)))
            return "deferred"
        g = grade(cases[tid], results_from_history(tr.history, tr.result, tr.status), FHIR_API_BASE)
        save(target, dict(**asdict(tr), correct=g["correct"], grader_log=g["grader_log"], totals=tr.totals(),
                          split=cases[tid]["split"], model_key=MODEL_KEY, finished_at=time.time(),
                          end_to_end_s=time.time() - start, experiment=meta_for(arm)))
        return "saved"

    schedule, tally = jobs(plan), Counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        for i, outcome in enumerate(pool.map(one, schedule), 1):
            tally[outcome] += 1
            if i % 25 == 0 or i == len(schedule):
                print(f"{i}/{len(schedule)} {dict(tally)} plan={dict(PLAN_STOP.is_set() and {'stop': True} or {})}", flush=True)
    if tally["deferred"] or tally["skipped"]:
        print("Incomplete: resume with the same command.", flush=True)


def report(cases, plan):
    bank = frozen_bank(plan)
    schedule = jobs(plan)
    missing = [j for j in schedule if not run_file(*j).exists()]
    if missing:
        raise ValueError(f"{len(missing)} of {len(schedule)} evaluations missing; report not written")
    recs = {}
    for tid, rep, arm in schedule:
        r = read(run_file(tid, rep, arm))
        if r["experiment"]["prompt_hash"] != digest(system_prompt(arm, bank)) or r["history"][0]["content"] != build_prompt(cases[tid]):
            raise ValueError(f"Stored run does not match protocol: {tid}/{rep}/{arm}")
        fresh = grade(cases[tid], results_from_history(r["history"], r["result"], r["status"]), FHIR_API_BASE)
        if fresh["correct"] != r["correct"]:
            raise ValueError(f"Independent grade differs: {tid}/{rep}/{arm}")
        recs[tid, rep, arm] = r
    rows = [dict(task=t, patient=cases[t]["eval_MRN"], split=cases[t]["split"],
                 baseline=recs[t, rep, "baseline"]["correct"], memory=recs[t, rep, "memory"]["correct"])
            for t in sorted(plan["held_out"]) for rep in REPS]
    strata = {k: paired_summary(rows if k == "all" else [r for r in rows if r["split"] == k]) for k in SPLITS}
    arms = {}
    for arm in ARMS:
        rs = [r for (_, _, a), r in recs.items() if a == arm]
        arms[arm] = dict(median_s=round(median(r["end_to_end_s"] for r in rs), 2),
                         input_tokens=sum(r["totals"]["prompt_tokens"] for r in rs),
                         output_tokens=sum(r["totals"]["completion_tokens"] for r in rs),
                         api_estimate_usd=round(sum(r["totals"]["cost_usd"] for r in rs), 2))
    lesson_usage = [u for p in (PRIVATE / "lessons").glob("*.json") for u in read(p)["usage"]]
    summary = dict(study=STUDY, model=MODEL_KEY, label=M["label"].replace(" (Claude Code)", f" {M['params']['effort']} (Claude Code)"), plan_hash=digest(plan),
                   bank_sha256=digest(bank), lessons=len(bank["lessons"]), failed_training_cases=len(bank["sources"]),
                   lesson_cost_usd=round(sum(u["cost_usd"] for u in lesson_usage), 2), verified=len(recs),
                   interrupted_attempts=len(list((PRIVATE / "attempts").glob("*.json"))), strata=strata, arms=arms,
                   finished_at=datetime.fromtimestamp(max(r["finished_at"] for r in recs.values()), timezone.utc).isoformat(timespec="seconds"))
    save(ROOT / f"outputs/metrics/memory_study_{SHORT[MODEL_KEY]}.json", summary)
    with (ROOT / f"outputs/metrics/memory_pairs_{SHORT[MODEL_KEY]}.csv").open("w", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(("model", "task_id", "split", "repetition", "baseline_correct", "memory_correct"))
        for tid in sorted(plan["held_out"]):
            for rep in REPS:
                scores = [str(recs[tid, rep, arm]["correct"]).lower() for arm in ARMS]
                writer.writerow((MODEL_KEY, tid, cases[tid]["split"], rep, *scores))
    md = [f"# Memory on held-out UCLA tasks: {summary['label']} replication", "",
          "Same frozen patient split, lesson rule and paired bootstrap as `memory_study.md` (Sol and Astra). "
          f"{summary['label']} through Claude Code on the Claude plan; training failures from its own archived runs. Baseline has no system prompt; "
          "the memory arm's system prompt is the lesson bank only. Generated by `scripts/memory_opus.py report`.", "",
          f"{summary['lessons']} lessons from {summary['failed_training_cases']} failed training cases (bank SHA-256 `{summary['bank_sha256'][:16]}…`). "
          f"{len(plan['held_out'])} held-out tasks × 3 repetitions per arm; all {len(recs)} runs regraded.", "",
          "| Cohort | Without lessons | With lessons | Difference (95% paired interval), pp | Improved / worsened |", "|---|---:|---:|---:|---:|"]
    for k, g in strata.items():
        md.append(f"| {SPLITS[k]} | {g['baseline']}/{g['n']} | {g['memory']}/{g['n']} | {g['delta_pp']:+.1f} "
                  f"({g['ci_pp'][0]:+.1f} to {g['ci_pp'][1]:+.1f}) | {g['improved']} / {g['worsened']} |")
    md += ["", "| Arm | Median end-to-end s | Input tokens | Output tokens | Est. API USD (uncached input) |", "|---|---:|---:|---:|---:|"]
    md += [f"| {a} | {s['median_s']:.1f} | {s['input_tokens']:,} | {s['output_tokens']:,} | ≈{s['api_estimate_usd']:.2f} |" for a, s in arms.items()]
    md += ["", f"Lesson generation ≈${summary['lesson_cost_usd']:.2f}. Nothing was billed (Claude plan). "
           f"{summary['interrupted_attempts']} interrupted attempts were retried and are kept outside the denominator.", ""]
    (ROOT / f"outputs/metrics/memory_study_{SHORT[MODEL_KEY]}.md").write_text("\n".join(md))
    print("\n".join(md))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("action", choices=("learn", "run", "report"))
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--model", choices=sorted(SHORT), default="opus-5.5-cc")
    args = ap.parse_args()
    configure(args.model)
    os.umask(0o077)
    cases = tasks()
    plan = checked_plan(cases)
    PRIVATE.mkdir(parents=True, exist_ok=True)
    with (PRIVATE / "study.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        print(f"Training {len(plan['training'])} tasks; held out {len(plan['held_out'])}", flush=True)
        {"learn": lambda: learn(cases, plan, args.workers), "run": lambda: run_all(cases, plan, args.workers),
         "report": lambda: report(cases, plan)}[args.action]()


if __name__ == "__main__":
    main()
