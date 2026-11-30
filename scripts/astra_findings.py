"""Summarize the Astra Codex run from local trajectories without exporting chart contents."""

import argparse
import csv
import io
import json
import math
import re
import statistics
import sys
import time
from collections import Counter, defaultdict
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL = "gpt-6.2-astra"
OUT = ROOT / "outputs/raw/astra-medium"


def configure_report(model):
    global MODEL, OUT
    MODEL = model
    OUT = ROOT / "outputs/raw" / f"{model.rsplit('-', 1)[-1]}-medium"


SPLITS = {
    "original": "Original",
    "new_patient": "Step 1",
    "reworded": "Step 2",
    "novel": "Step 3",
}


def replace(path, contents):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(contents)
    tmp.replace(path)


def write_csv(name, rows):
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(rows[0]))
    writer.writeheader()
    writer.writerows(rows)
    replace(OUT / name, buf.getvalue())


def pct(vals, q):
    vals = sorted(vals)
    idx = (len(vals) - 1) * q
    return vals[math.floor(idx)] + (idx % 1) * (
        vals[math.ceil(idx)] - vals[math.floor(idx)]
    )


def opus_comparison(rows):
    name = MODEL.rsplit("-", 1)[-1].capitalize()
    path = ROOT / "outputs/runs/opus-5.5-cc.jsonl"
    if not path.exists():
        return []
    opus = {}
    with path.open() as fh:
        for line in fh:
            if not line.endswith("\n"):
                continue  # Writer may be appending the final record.
            r = json.loads(line)
            if r["status"] in {
                "model_error",
                "task_error",
            } or "grader exception:" in r.get("grader_log", ""):
                continue
            if (
                r["model_params"].get("backend") != "claude-code"
                or r["model_params"].get("effort") != "high"
            ):
                continue
            opus[r["task_id"], r["run"]] = r["correct"]
    pairs = [
        (r, opus[r["task"], r["repeat"]])
        for r in rows
        if (r["task"], r["repeat"]) in opus
    ]
    lines = [
        "",
        "## Matched Opus comparison",
        "",
        f"Each pair uses the same task and repetition number. {name} used medium reasoning on Codex and Opus 5.5 used high effort on Claude Code. Model and backend both differ.",
        "",
        f"| Cohort | Pairs | {name} passes | Opus passes | Only {name} passed | Only Opus passed |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for split, label in list(SPLITS.items()) + [("all", "All")]:
        group = [
            (r["strict_pass"], b)
            for r, b in pairs
            if split == "all" or r["split"] == split
        ]
        lines.append(
            f"| {label} | {len(group)} | {sum(a for a, b in group)} | {sum(b for a, b in group)} | {sum(a and not b for a, b in group)} | {sum(b and not a for a, b in group)} |"
        )
    return lines


def subgroup_report(rows, cases):
    metadata = {c["id"]: c for c in cases}
    groups = defaultdict(list)
    for r in rows:
        task = metadata[r["task"]]
        split = SPLITS[r["split"]]
        for dimension in ("base_type", "kind"):
            groups[split, dimension, task[dimension]].append(r)
        tags = task.get("variant_tags", [])
        for tag in tags:
            if tag in {"core", "control", "case", "extra"}:
                groups[split, "role", tag].append(r)
            if tag in {"A_team", "B_abbrev", "C_identifier"}:
                groups[split, "wording", tag].append(r)
    summary = []
    for (split, dimension, category), group in sorted(groups.items()):
        passed = sum(r["strict_pass"] for r in group)
        times = [r["case_wall_s"] for r in group]
        summary.append(
            {
                "split": split,
                "dimension": dimension,
                "category": category,
                "tasks": len({r["task"] for r in group}),
                "scored": len(group),
                "passed": passed,
                "accuracy": passed / len(group),
                "median_s": pct(times, 0.5),
                "p95_s": pct(times, 0.95),
            }
        )
    write_csv("subgroups.csv", summary)
    result = [
        "",
        "## Step 3 results by case role",
        "",
        "| Role | Strict passes / runs | Accuracy |",
        "|---|---:|---:|",
    ]
    for row in summary:
        if row["split"] == "Step 3" and row["dimension"] == "role":
            result.append(
                f"| {row['category']} | {row['passed']} / {row['scored']} | {row['accuracy']:.1%} |"
            )
    result.extend(
        [
            "",
            "Task families, lookup and action tasks, and Step 2 wording variants are broken down in subgroups.csv.",
        ]
    )
    return result


def direct_api_baseline():
    # Prompt strings stay in memory, and only aggregate token differences are exported.
    path = ROOT / "medagent/outputs/runs" / f"{MODEL}.jsonl"
    baseline = defaultdict(list)
    if path.exists():
        for line in path.read_text().splitlines():
            rec = json.loads(line)
            first = rec["steps"][0]
            if first["prompt_tokens"]:
                baseline[rec["history"][0]["content"]].append(first["prompt_tokens"])
    return {prompt: statistics.median(counts) for prompt, counts in baseline.items()}


def direct_api_estimate(rows, turns, differences, splits):
    if not differences:
        return []
    deltas = [statistics.median(ds) for ds in differences.values()]
    overhead = statistics.median(deltas)
    if overhead <= 0:
        return []
    cost = Counter()
    for turn in turns:
        inp = max(0, turn["input_tokens"] - overhead)
        in_rate, out_rate = (2, 10) if MODEL.endswith("-sol") else (8, 40)
        if inp > 272000:
            in_rate, out_rate = 2 * in_rate, 1.5 * out_rate
        cost[turn["split"]] += (inp * in_rate + turn["output_tokens"] * out_rate) / 1e6
    result = [
        "",
        "## Direct benchmark API estimate",
        "",
        f"On {len(deltas)} distinct identical first prompts, Codex used a median of {overhead:,.0f} additional input tokens over Dimitrios’s {MODEL} API client (range {min(deltas):,.0f}–{max(deltas):,.0f}). Subtracting that fixed overhead on each turn and keeping observed output gives **${sum(cost.values()):,.2f}** for the completed runs using standard uncached API rates. Later-turn overhead and model behavior can vary. Actual prompt caching could lower the cost.",
    ]
    done = Counter(r["split"] for r in rows)
    planned = Counter(splits.values())
    if all(done[s] for s in planned) and len(rows) < 3 * len(splits):
        projected = sum(3 * n * cost[s] / done[s] for s, n in planned.items())
        result.extend(
            [
                "",
                f"At the current mean within each cohort, the full direct API batch would cost about **${projected:,.2f}**. This projection updates as the remaining cases run.",
            ]
        )
    return result


def glucose_value_matches(record):
    # Use the same latest measurement printed by Stanford's task7 grader. Only
    # compare an explicitly unit-labelled, unambiguous concentration in the answer.
    reference = re.match(
        r"^task7_\d+\s+\[(-?\d+(?:\.\d+)?)\]", record["grader_log"].strip()
    )
    try:
        answer = json.loads(record["result"] or "null")
    except ValueError:
        return False
    if (
        not reference
        or not isinstance(answer, list)
        or len(answer) != 1
        or not isinstance(answer[0], str)
    ):
        return False
    values = re.findall(
        r"(?<![\w.])(-?\d+(?:\.\d+)?)\s*mg\s*/\s*dL\b", answer[0], re.IGNORECASE
    )
    return len(values) == 1 and Decimal(values[0]) == Decimal(reference[1])


def save_study_report(content):
    metrics = ROOT / "outputs/metrics"
    metrics.mkdir(exist_ok=True)
    stem = OUT.name.replace("-", "_")
    replace(metrics / f"{stem}_subgroups.csv", (OUT / "subgroups.csv").read_text())
    content = content.replace(
        "are in cases.csv and turns.csv.",
        f"are in the local {OUT.relative_to(ROOT)}/cases.csv and turns.csv files.",
    )
    content = content.replace(
        "are broken down in subgroups.csv.",
        f"are broken down by cohort. [Subgroup results]({stem}_subgroups.csv)",
    )
    replace(metrics / f"{stem}.md", content)


def report():
    cases = json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())
    splits = {c["id"]: c.get("split", "original") for c in cases}
    expected = {(tid, rep) for tid in splits for rep in (1, 2, 3)}
    first_start, last_finish = float("inf"), 0.0
    rows, turns = [], []
    baseline = direct_api_baseline()
    differences = defaultdict(list)
    seen = set()
    by_split = defaultdict(list)
    outcomes = defaultdict(list)
    states = Counter()
    glucose = Counter()
    for p in sorted((OUT / "runs").glob("*.json")):
        rec = json.loads(p.read_text())
        k = (rec["task_id"], rec["run"])
        assert (
            k in expected
            and k not in seen
            and rec["model"] == MODEL
            and rec["model_params"]["effort"] == "medium"
        )
        first_start = min(first_start, rec["started_at"])
        last_finish = max(last_finish, rec["finished_at"])
        seen.add(k)
        if splits[k[0]] == "original" and re.fullmatch(r"task7_\d+", k[0]):
            glucose["n"] += 1
            glucose["strict"] += rec["correct"]
            glucose["numeric"] += glucose_value_matches(rec)
        first_prompt = rec["history"][0]["content"]
        if first_prompt in baseline:
            differences[first_prompt].append(
                rec["steps"][0]["prompt_tokens"] - baseline[first_prompt]
            )
        base = {"task": k[0], "repeat": k[1], "split": splits[k[0]]}
        details = []
        for s in rec["steps"]:
            m = s["meta"]
            usage = m["usage"]
            detail = dict(
                **base,
                round=s["round"],
                action=s["action"],
                wall_s=m["latency_s"],
                server_turn_ms=m["codex_turn_ms"],
                input_tokens=usage["inputTokens"],
                cached_input_tokens=usage["cachedInputTokens"],
                output_tokens=usage["outputTokens"],
                reasoning_tokens=usage["reasoningOutputTokens"],
                estimated_api_usd=m["api_estimate_usd"],
                estimated_uncached_usd=m["uncached_estimate_usd"],
            )
            details.append(detail)
        turns.extend(details)
        r = dict(
            **base,
            strict_pass=rec["correct"],
            status=rec["status"],
            turns=len(details),
            case_wall_s=rec["wall_s"],
            end_to_end_s=rec["end_to_end_s"],
            estimated_api_usd=sum(t["estimated_api_usd"] for t in details),
            estimated_uncached_usd=sum(t["estimated_uncached_usd"] for t in details),
        )
        rows.append(r)
        by_split[r["split"]].append(r)
        outcomes[k[0]].append(r["strict_pass"])
        states[r["status"]] += 1
    if not rows:
        return False
    write_csv("cases.csv", rows)
    write_csv("turns.csv", turns)
    total = len(expected)
    lines = [
        f"# GPT-6.2 {MODEL.rsplit('-', 1)[-1].capitalize()} · medium reasoning",
        "",
        f"Updated {datetime.now(UTC):%Y-%m-%d %H:%M UTC}. {len(rows):,} of {total:,} distinct task repetitions scored.",
        "",
        "The 425 frozen tasks each have three independent Codex conversations. Scores use the repository’s strict reference grader.",
        "",
        "| Cohort | Scored / planned | Strict passes | Accuracy | Median case | P95 case | API cost at Codex token mix |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    for split, label in list(SPLITS.items()) + [("all", "All")]:
        group = rows if split == "all" else by_split[split]
        target = (
            total if split == "all" else 3 * sum(s == split for s in splits.values())
        )
        if not group:
            lines.append(f"| {label} | 0 / {target} | — | — | — | — | — |")
            continue
        passed = sum(r["strict_pass"] for r in group)
        wall = [r["case_wall_s"] for r in group]
        cost = sum(r["estimated_api_usd"] for r in group)
        lines.append(
            f"| {label} | {len(group)} / {target} | {passed} | {passed / len(group):.1%} | {pct(wall, 0.5):.1f} s | {pct(wall, 0.95):.1f} s | ${cost:.2f} |"
        )
    total_cost = sum(t["estimated_api_usd"] for t in turns)
    uncached = sum(t["estimated_uncached_usd"] for t in turns)
    wall = [t["wall_s"] for t in turns]
    complete = [s for s in outcomes.values() if len(s) == 3]
    attempts = [json.loads(f.read_text()) for f in (OUT / "attempts").glob("*.json")]
    extra = sum(t["api_estimate_usd"] for r in attempts for t in r["turns"])
    lines.extend(
        [
            "",
            "## Timing and cost",
            "",
            f"Elapsed time from the first case start to the latest saved case was {(last_finish - first_start) / 60:.1f} minutes. Measured {len(turns):,} model turns. Turn latency was {pct(wall, 0.5):.2f} s median and {pct(wall, 0.95):.2f} s at the 95th percentile. Mean end-to-end case time including session setup and grading was {statistics.mean(r['end_to_end_s'] for r in rows):.2f} s.",
            "",
            f"Scored runs would cost **${total_cost:.2f}** at API list rates with the observed token cache mix, or **${uncached:.2f}** with uncached input. Trials ran through the ChatGPT subscription. Codex supplies its own context, and cache hit rates and latency can differ through the API.",
            "",
            f"Input tokens {sum(t['input_tokens'] for t in turns):,}, cached input {sum(t['cached_input_tokens'] for t in turns):,}, output {sum(t['output_tokens'] for t in turns):,}, including {sum(t['reasoning_tokens'] for t in turns):,} reasoning tokens.",
            "",
            f"The estimate uses OpenAI Standard rates and applies the published higher rates to long prompts. [Model pricing](https://developers.openai.com/api/docs/models/{MODEL})",
            "",
            f"Recorded {len(attempts)} interrupted or failed attempts outside the score denominator. Their metered turns add ${extra:.2f} in estimated API cost. Unmetered interrupted turns have unknown usage.",
            "",
            "## Outcomes",
            "",
            ", ".join(f"{n} {s}" for s, n in sorted(states.items())) + ".",
            "",
            f"Of {len(complete)} cases with all three repetitions, {sum(all(s) for s in complete)} passed all three and {sum(any(s) and not all(s) for s in complete)} had mixed results.",
            "",
            "Individual case outcomes and turn-level timing, tokens and estimates are in cases.csv and turns.csv. Latencies include client and service overhead.",
        ]
    )
    if all(by_split[s] for s in SPLITS) and len(rows) < total:
        proj = sum(
            statistics.mean(r["estimated_api_usd"] for r in by_split[s])
            * 3
            * sum(v == s for v in splits.values())
            for s in SPLITS
        )
        lines.extend(
            [
                "",
                f"Provisional full-batch projection at the observed mean cost within each cohort is ${proj:,.2f}. Task mix within unfinished cohorts can change this estimate.",
            ]
        )
    lines.extend(direct_api_estimate(rows, turns, differences, splits))
    if glucose["n"]:
        lines.extend(
            [
                "",
                "## Glucose lookup format",
                "",
                f"On the original latest-glucose task, {MODEL} passed {glucose['strict']}/{glucose['n']} strict checks. In {glucose['numeric']}/{glucose['n']} answers, a single explicitly labelled mg/dL value matched the reference numerically. The grader requires a JSON list containing a number. This descriptive check leaves the primary scores intact.",
            ]
        )
    lines.extend(subgroup_report(rows, cases))
    lines.extend(opus_comparison(rows))
    if seen == expected:
        sys.path.insert(0, str(ROOT))
        from scripts.astra_verify import verify

        audit = verify(model=MODEL, output=OUT)
        lines.extend(
            [
                "",
                "## Independent regrade and electrolyte orders",
                "",
                f"Replaying all {audit['verified_runs']:,} saved trajectories through the reference grader reproduced every strict verdict. For the secondary analysis, only magnesium and potassium tasks in Steps 1 and 2 use the alternate rules. All other task verdicts stay in the denominator.",
                "",
                "| Cohort | Strict | Route format | Plus route synonyms | Orders only |",
                "|---|---:|---:|---:|---:|",
            ]
        )
        for key, g in audit["steps12"].items():
            cols = [
                f"{g[k]} / {g['runs']}"
                for k in [
                    "strict",
                    "level1_format_fix",
                    "level2_plus_synonyms",
                    "level3_orders_only",
                ]
            ]
            lines.append("| " + " | ".join([SPLITS[key], *cols]) + " |")

    content = "\n".join(lines) + "\n"
    replace(OUT / "findings.md", content)
    if seen == expected:
        save_study_report(content)
    return seen == expected


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--watch", action="store_true")
    ap.add_argument("--model", choices=["gpt-6.2-astra", "gpt-6.2-sol"], default=MODEL)
    args = ap.parse_args()
    configure_report(args.model)
    while True:
        if report() or not args.watch:
            break
        time.sleep(45)
