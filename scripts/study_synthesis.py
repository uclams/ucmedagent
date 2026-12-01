"""Reconcile local study snapshots, with optional read-only refresh of aggregate clinician review counts."""
import argparse
import csv
import json
from datetime import datetime, timezone
from statistics import median

import numpy as np

from scripts.astra_findings import glucose_value_matches
from scripts.study_results import DIRECTORIES, NEON_EFFORTS, NEON_XHIGH, ROOT, SPLITS, inputs, load_series

DATA = ROOT / "webapp/src/data"
METRICS = ROOT / "outputs/metrics"
NEON = NEON_XHIGH


def csv_rows(name):
    with (METRICS / name).open() as f:
        return list(csv.DictReader(f))


def neon_effort_comparison(by_model, tasks):
    """Compare configurations on exactly the same Stanford and Step 3 repetitions."""
    splits = ("original", "novel")
    matched = {(tid, rep) for tid, task in tasks.items() if task["split"] in splits for rep in (1, 2, 3)}
    if matched != by_model[NEON].keys():
        raise ValueError("The Neon extra-high archive does not cover the planned matched panel")
    result = {}
    for key, effort in NEON_EFFORTS.items():
        archived = load_series(key, tasks)
        rows = {pair: archived[pair] for pair in matched}
        if any(r["correct"] != by_model[key][pair] for pair, r in rows.items()):
            raise ValueError(f"Archived scores differ from the published scores for {key}")
        groups = {}
        for split in ("all", *splits):
            records = [r for r in rows.values() if split == "all" or r["split"] == split]
            output = sum(r["totals"]["completion_tokens"] for r in records)
            thinking = sum(r["totals"]["reasoning_tokens"] for r in records)
            groups[split] = dict(n=len(records), passed=sum(r["correct"] for r in records),
                                 median_s=round(median(r["end_to_end_s"] for r in records), 1),
                                 median_loop_s=round(median(r["wall_s"] for r in records), 1),
                                 cost_usd=round(sum(r["totals"]["cost_usd"] for r in records), 2),
                                 thinking_pct=round(100 * thinking / output, 1))
        result[effort] = groups
    return result


def compare_leaders(models, by_model, tasks):
    """Exploratory paired task bootstrap comparing the two highest complete strict scores."""
    leader, runner_up = sorted((m for m in models if m["complete"]), key=lambda m: -m["passed"])[:2]
    a, b = by_model[leader["key"]], by_model[runner_up["key"]]
    rng = np.random.default_rng(20261130)
    draws = 50_000
    total_draws = np.zeros(draws)
    total_runs = 0
    total_gain = 0

    def interval(gain, n, samples):
        return dict(delta_pp=round(100 * gain / n, 2),
                    ci_pp=np.round(np.quantile(100 * samples / n, [0.025, 0.975]), 2).tolist())

    strata = {}
    for split in SPLITS:
        tids = sorted(tid for tid, t in tasks.items() if t["split"] == split)
        diffs = np.array([sum(int(a[tid, i]) - int(b[tid, i]) for i in (1, 2, 3)) for tid in tids])
        samples = np.concatenate([rng.choice(diffs, size=(1000, len(tids))).sum(axis=1)
                                  for _ in range(draws // 1000)])
        n, gain = 3 * len(tids), int(diffs.sum())
        strata[split] = interval(gain, n, samples)
        total_draws += samples
        total_runs += n
        total_gain += gain
    orders = [(tid, i) for tid, t in tasks.items() if t["split"] == "novel" and t["base_type"] == "task26"
              for i in (1, 2, 3)]
    repeatable = {k: sum(all(series[tid, i] for i in (1, 2, 3)) for tid in tasks)
                  for k, series in (("leader", a), ("runner_up", b))}
    return dict(leader=leader["label"], runner_up=runner_up["label"],
                all=interval(total_gain, total_runs, total_draws), splits=strata,
                repeatable=dict(tasks=len(tasks), **repeatable),
                drug_orders=dict(n=len(orders), leader=sum(a[k] for k in orders), runner_up=sum(b[k] for k in orders)))


def review_snapshot():
    from scripts.publish_runs import api, token

    # Count first reviews by distinct run. Count reviewer verdicts separately for agreement.
    sql = """WITH per_run AS (
        SELECT r.id, r.model_key, r.split, r.evidence,
            count(g.id) AS reviews,
            count(g.id) FILTER (WHERE g.verdict='partial') AS partial,
            count(g.id) FILTER (WHERE g.verdict='correct' AND r.correct OR g.verdict='incorrect' AND NOT r.correct) AS agree,
            count(g.id) FILTER (WHERE g.harm='potentially_harmful') AS harmful,
            count(g.id) FILTER (WHERE g.harm='harmless') AS harmless,
            count(g.id) FILTER (WHERE g.harm='needs_correction') AS correction,
            bool_or((g.verdict='correct') <> r.correct OR g.harm='potentially_harmful') AS needs_second
        FROM medagentbench.runs r LEFT JOIN medagentbench.manual_grade_status g
          ON g.run_id=r.id AND NOT g.verdict_pending
        WHERE r.source <> 'reference' GROUP BY r.id
    )
    SELECT model_key, split, count(*) AS hosted,
        count(*) FILTER (WHERE evidence <> 'score_only') AS reviewable,
        count(*) FILTER (WHERE reviews>0) AS reviewed, sum(reviews)::int AS verdicts,
        sum(partial)::int AS partial, sum(agree)::int AS agree, sum(harmful)::int AS potentially_harmful,
        sum(harmless)::int AS harmless, sum(correction)::int AS needs_correction,
        count(*) FILTER (WHERE reviews=1 AND needs_second AND evidence <> 'score_only') AS needs_second
    FROM per_run GROUP BY model_key,split ORDER BY model_key,split"""
    rows = api(sql, token(), read_only=True)
    if not rows:
        raise ValueError("Hosted review snapshot is empty")
    return {"as_of": datetime.now(timezone.utc).isoformat(timespec="seconds"), "rows": rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh-review", action="store_true")
    args = parser.parse_args()
    review_path = DATA / "study-review.json"
    if args.refresh_review:
        review = review_snapshot()
        review_path.write_text(json.dumps(review, indent=2) + "\n")
    review = json.loads(review_path.read_bytes())
    study = json.loads((DATA / "study-results.json").read_bytes())
    scores = json.loads((DATA / "study-scores.json").read_bytes())[1:]
    by_model = {}
    for key, tid, split, rep, correct, _, _exception in scores:
        series = by_model.setdefault(key, {})
        if (tid, rep) in series:
            raise ValueError(f"Duplicate score for {key}/{tid}/{rep}")
        series[tid, rep] = correct
    tasks, _ = inputs()
    ci = {(r["model_key"], r["split"]): r for r in csv_rows("sr_task_ci.csv")}
    costs = {r["model_key"]: r for r in csv_rows("cost_time.csv")}
    paging = json.loads((METRICS / "robustness.json").read_bytes())["paging"]["models"]
    neon = by_model[NEON]
    neon_plan = 3 * sum(t["split"] in ("original", "novel") for t in tasks.values())
    available = load_series(NEON, tasks)
    cases = {pair: available[pair] for pair in neon}
    if any(r["correct"] != neon[pair] for pair, r in cases.items()):
        raise ValueError("Stored Neon verdict differs from the published score export")
    time_s = [r["end_to_end_s"] for r in cases.values()]
    sample = {"key": NEON, "planned": neon_plan, "n": len(neon), "passed": sum(neon.values()),
              "tasks": len({tid for tid, _ in neon}), "median_s": round(median(time_s), 1),
              "latest_finish": datetime.fromtimestamp(max(r["finished_at"] for r in cases.values()), timezone.utc).isoformat(timespec="seconds"),
              "estimated_api_usd": round(sum(r["totals"]["cost_usd"] for r in cases.values()), 2)}
    full = []
    glucose = []
    glucose_new = {}
    weights = {"unitless": 0, "bare_posts": 0, "unitless_passed": 0, "explicit": 0, "explicit_passed": 0}
    for m in study["models"]:
        key = m["key"]
        for split, group in [("all", m), *m["splits"].items()]:
            interval = ci.get((key, split))
            if group["n"] and (interval is None or (int(interval["n_runs"]), int(interval["k"])) != (group["n"], group["passed"])):
                raise ValueError(f"Paper and site scores differ for {key}, {split}")
        if not m["complete"]:
            continue
        series, cost = by_model[key], costs[key]
        step3 = {pair: ok for pair, ok in series.items() if tasks[pair[0]]["split"] == "novel"}
        patients_tasks = {tid for tid, _ in step3}
        all_three = sum(all(step3[tid, i] for i in (1, 2, 3)) for tid in patients_tasks)
        interval = ci[key, "novel"]
        full.append(dict(key=key, label=m["label"], matched=sum(series[pair] for pair in neon),
                         step3_all_three=all_three, step3_tasks=len(patients_tasks),
                         step3_lo=float(interval["ci_task_lo"]), step3_hi=float(interval["ci_task_hi"]),
                         mean_s=round(float(cost["sec_per_task"]), 1), cost_usd=round(float(cost["total_cost"]), 2),
                         cost_basis=cost["cost_basis"], paged=paging[key]["paged_n"],
                         passed_paged=paging[key]["correct_paged"], other=paging[key]["not_paged_n"],
                         passed_other=paging[key]["correct_not_paged"]))
        records = load_series(key, tasks)
        if key.endswith("-codex") or key in ("gemini-4-neon-low-agy", "haiku-5.5-cc-medium"):
            lookups = [r for (tid, _), r in records.items() if tasks[tid]["split"] == "original" and tasks[tid]["base_type"] == "task7"]
            with_units = sum(glucose_value_matches(r) for r in lookups)
            strict = sum(r["correct"] for r in lookups)
            if key.endswith("-codex"):
                glucose.append(dict(key=key, runs=len(lookups), strict=strict, numeric_with_units=with_units))
            else:
                glucose_new[key] = dict(attempts=len(lookups), strict=strict, with_units=with_units)
        for (tid, _), r in records.items():
            if tid in ("task23_v59", "task23_v60"):
                weights["unitless"] += 1
                weights["unitless_passed"] += int(r["correct"])
                posts = [s.get("payload") for s in r["steps"] if s["action"] == "POST"]
                values = [p for body in posts for p in (body if isinstance(body, list) else [body]) if isinstance(p, dict)]
                if any(p.get("resourceType") == "Observation" and p.get("code", {}).get("text") in ("WT", "Weight")
                       and p.get("valueString") == "150" and not p.get("valueQuantity") for p in values):
                    weights["bare_posts"] += 1
            elif tid == "task23_v61":
                weights["explicit"] += 1
                weights["explicit_passed"] += int(r["correct"])
    full_keys = {r["key"] for r in full}
    coverage = [r for r in review["rows"] if r["model_key"] in full_keys and r["split"] == "novel"]
    reviews = {key: sum(r[key] for r in coverage) for key in ("reviewed", "hosted", "reviewable", "needs_second")}
    if reviews["hosted"] != sum(m["splits"]["novel"]["n"] for m in study["models"] if m["complete"]):
        raise ValueError("Hosted and formal Step 3 comparison have different denominators")
    totals = {key: sum(r[key] for r in review["rows"]) for key in
              ("agree", "partial", "verdicts", "harmless", "needs_correction", "potentially_harmful")}
    reviews["reviewed_models"] = len({r["model_key"] for r in coverage if r["reviewed"]})
    with (METRICS / "clinical_review.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(review["rows"][0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(review["rows"])
    sensitivity = []
    for key in ("gpt-6.2-astra-medium-codex", "gpt-6.2-sol-medium-codex"):
        checked = json.loads((ROOT / "outputs/raw" / DIRECTORIES[key][0] / "validation.json").read_bytes())
        if not checked["complete"]:
            raise ValueError(f"Incomplete verification for {key}")
        for split, row in checked["steps12"].items():
            ref = ci[key, split]
            if (row["strict"], row["runs"]) != (int(ref["k"]), int(ref["n_runs"])):
                raise ValueError(f"Sensitivity denominator differs for {key}/{split}")
            sensitivity.append(dict(key=key, split=split, **row))
    followup = json.loads((METRICS / "presentation_followup.json").read_bytes())
    wording = followup["wording_trial"]
    llama_replay = json.loads((METRICS / "discussion_checks.json").read_bytes())["finish_parentheses"]["llama-3.3-70b"]
    result = {"sensitivity": sensitivity, "glucose": glucose, "full": full, "neon": sample,
              "neon_effort": neon_effort_comparison(by_model, tasks),
              "glucose_wording": {"cases": wording["synthetic_charts"], "models": wording["models"]},
              "glucose_format_audit": {**followup["original_glucose"], **glucose_new},
              "llama_parentheses": {"strict": llama_replay["strict"], "replay": llama_replay["parentheses"]},
              "leaders": compare_leaders(study["models"], by_model, tasks),
              "weight": weights, "review": {**reviews, **totals, "as_of": review["as_of"]}}
    (DATA / "study-analysis.json").write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
