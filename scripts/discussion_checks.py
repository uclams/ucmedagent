"""Replay terminal-format and medication-order checks and freeze a matched Neon comparison."""
import argparse
import json
import re
from collections import Counter
from datetime import datetime, timezone
from statistics import median

from scripts.memory_experiment import ARMS, REPS, checked_plan, digest, read, save, tasks
from scripts.memory_openrouter import MODELS, conditions, frozen_banks, run_file, score, validate_run
from scripts.memory_results import paired_summary
from scripts.study_results import ROOT, load_series

OUTPUT = ROOT / "outputs/metrics/discussion_checks.json"
NEON = "gemini-4-neon-xhigh-agy"


def finish_check(case, run):
    """Wrap a standalone, already valid FINISH array at the final turn. Preserve the argument verbatim."""
    if run["status"] != "agent_invalid_action":
        return False, run["correct"]
    last = run["steps"][-1]["model_output"]
    match = re.fullmatch(r"FINISH\s*(\[.*\])", last.strip(), re.S)
    if not match:
        return False, run["correct"]
    argument = match[1]
    try:
        json.loads(argument)
    except ValueError:
        return False, run["correct"]

    history = list(run["history"])
    if history[-1] != {"role": "agent", "content": last} or run["result"] is not None or run["correct"]:
        raise ValueError("Invalid action lacks the expected ungraded terminal state")
    history[-1] = {"role": "agent", "content": f"FINISH({argument})"}
    return True, score(case, history, argument, "completed")["correct"]


def syntax_results():
    cases = tasks()
    plan = checked_plan(cases)
    settings = conditions(plan, frozen_banks(plan))
    published = read(ROOT / "outputs/metrics/memory_study_openrouter.json")
    results = {}
    for model in MODELS:
        paired_scores = {"strict": [], "parentheses": []}
        arm_counts = {arm: Counter() for arm in ARMS}
        losses = Counter()
        for task in sorted(plan["held_out"]):
            case = cases[task]
            for repeat in REPS:
                pair = {}
                for arm in ARMS:
                    job = model, task, repeat, arm
                    run = read(run_file(*job))
                    validate_run(run, job, case, settings[model, arm][1])
                    eligible, passed = finish_check(case, run)
                    invalid = run["status"] == "agent_invalid_action"
                    pair[arm] = {"strict": run["correct"], "parentheses": passed, "invalid": invalid, "eligible": eligible}
                    arm_counts[arm].update(
                        invalid=invalid, array_without_parentheses=eligible, recovered=passed and not run["correct"]
                    )
                memory = pair["memory"]
                if pair["baseline"]["strict"] and not memory["strict"]:
                    losses.update(total=1, invalid=memory["invalid"], array_without_parentheses=memory["eligible"],
                                  recovered=memory["parentheses"])
                for rule, rows in paired_scores.items():
                    rows.append({"task": task, "patient": case["eval_MRN"],
                                 "baseline": pair["baseline"][rule], "memory": memory[rule]})

        stats = {rule: paired_summary(rows) for rule, rows in paired_scores.items()}
        if stats["strict"] != published["models"][model]["strata"]["all"]:
            raise ValueError(f"Strict scores do not reconcile for {model}")
        results[model] = dict(**stats, arms=arm_counts, strict_losses=losses)
    return results


def matched_and_orders(through):
    cases = {case["id"]: case for case in read(ROOT / "ucla/tasks/combined_340.json")}
    medication_cases = {task for task, case in cases.items() if case.get("split") == "novel" and case["base_type"] == "task26"}
    indicated = {}
    with (ROOT / "outputs/runs/reference.jsonl").open() as source:
        for line in source:
            reference = json.loads(line)
            task = reference["task_id"]
            if task in medication_cases and reference["correct"]:
                indicated[task] = bool(reference["expected"]["posts"])
    if set(indicated) != medication_cases or Counter(indicated.values()) != {False: 10, True: 4}:
        raise ValueError("Drug-order cases or reference orders differ")

    neon = {pair: run for pair, run in load_series(NEON, cases).items() if run["finished_at"] <= through}
    if not neon:
        raise ValueError("No Neon run was available at this cutoff")
    comparison_tasks = {task for task, _ in neon} | medication_cases
    subset = {task: cases[task] for task in comparison_tasks}
    pairs_by_split = {split: [pair for pair in neon if cases[pair[0]]["split"] == split] for split in ("original", "novel")}
    if sum(map(len, pairs_by_split.values())) != len(neon):
        raise ValueError("Unexpected cohort in the Neon panel")

    matched, orders = {}, {}
    for config in read(ROOT / "webapp/src/data/study-analysis.json")["full"]:
        model = config["key"]
        runs = load_series(model, subset)
        matched[model] = {split: sum(runs[pair]["correct"] for pair in pairs) for split, pairs in pairs_by_split.items()}
        counts = {"withhold": Counter(), "indicated": Counter()}
        for task in sorted(medication_cases):
            group = counts["indicated" if indicated[task] else "withhold"]
            for repeat in REPS:
                run = runs[task, repeat]
                attempted_order = any(
                    step["action"] == "POST"
                    and isinstance(step.get("payload"), dict)
                    and step["payload"].get("resourceType") == "MedicationRequest"
                    for step in run["steps"]
                )
                group.update(runs=1, attempted_medication_order=attempted_order, strict_passes=run["correct"])
        orders[model] = counts

    snapshot = {
        "through": datetime.fromtimestamp(through, timezone.utc).isoformat(),
        "last_run": datetime.fromtimestamp(max(run["finished_at"] for run in neon.values()), timezone.utc).isoformat(),
        "n": len(neon), "distinct_tasks": len({task for task, _ in neon}),
        "passed": sum(run["correct"] for run in neon.values()), "planned": 1095,
        "median_s": round(median(run["end_to_end_s"] for run in neon.values()), 1),
        "membership_sha256": digest(sorted(neon)),
        "by_split": {split: {"n": len(pairs), "passed": sum(neon[pair]["correct"] for pair in pairs)}
                     for split, pairs in pairs_by_split.items()},
        "matched": matched,
    }
    return orders, snapshot


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--neon-through", default="2026-11-30T19:02:00+00:00",
                        help="Inclusive UTC cutoff for the incomplete series")
    cutoff = datetime.fromisoformat(parser.parse_args().neon_through)
    if cutoff.utcoffset() is None:
        parser.error("Include the UTC offset")
    orders, neon = matched_and_orders(cutoff.timestamp())
    save(OUTPUT, {"finish_parentheses": syntax_results(), "medication_orders": orders, "neon": neon})
    print(f"Verified both OpenRouter arms, {len(orders)} medication-order configurations and {neon['n']} matched Neon repetitions.")


if __name__ == "__main__":
    main()
