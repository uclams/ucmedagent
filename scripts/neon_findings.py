"""Summarize Gemini 4 Neon (XHigh, Antigravity CLI) trajectories, stats, and API price estimates."""
from __future__ import annotations

import argparse
import csv
import io
import json
import math
import statistics
import sys
import time
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "outputs/raw/neon-xhigh"
SPLITS = {
    "original": "Original",
    "novel": "Step 3",
    "new_patient": "Step 1",
    "reworded": "Step 2",
}
TARGET_SPLITS = ("original", "novel")

RATE_INPUT = 3.00
RATE_CACHE_READ = 0.15
RATE_OUTPUT = 15.00
RATE_FLEX_MULT = 0.50
Z = 1.959964


def replace(path: Path, contents: str):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(contents)
    tmp.replace(path)


def write_csv(name: str, rows: list[dict]):
    if not rows:
        return
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(rows[0]))
    writer.writeheader()
    writer.writerows(rows)
    replace(OUT / name, buf.getvalue())


def pct(vals: list[float], q: float) -> float:
    vals = sorted(vals)
    idx = (len(vals) - 1) * q
    return vals[math.floor(idx)] + (idx % 1) * (vals[math.ceil(idx)] - vals[math.floor(idx)])


def wilson(k: int, n: int) -> tuple[float, float, float]:
    if n == 0:
        return (0.0, 0.0, 0.0)
    p = k / n
    d = 1 + Z * Z / n
    c = (p + Z * Z / (2 * n)) / d
    h = Z * math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d
    return p, max(0.0, c - h), min(1.0, c + h)


def openrouter_neon_steps12():
    """Load the existing 180 OpenRouter Gemini 4 Neon runs (Steps 1 & 2) for context & overhead estimation."""
    path = ROOT / "outputs/runs/gemini-4-neon.jsonl"
    if not path.exists():
        return [], {}
    rows = []
    prompt_len_tokens = []
    for line in path.read_text().splitlines():
        if not line.strip():
            continue
        r = json.loads(line)
        if r.get("status") == "model_error":
            continue
        rows.append(r)
        if r.get("steps") and r["steps"][0].get("prompt_tokens") and r.get("history"):
            prompt_len_tokens.append((len(r["history"][0]["content"]), r["steps"][0]["prompt_tokens"]))
    # Estimate chars-per-token on Gemini tokenizer from the 180 OpenRouter first prompts
    meta = {}
    if prompt_len_tokens:
        ratios = [chars / toks for chars, toks in prompt_len_tokens if toks > 0]
        meta["median_chars_per_token"] = statistics.median(ratios)
        meta["openrouter_first_prompt_median_tokens"] = statistics.median(t for _, t in prompt_len_tokens)
    return rows, meta


def estimate_cli_overhead(turns: list[dict], or_meta: dict) -> float | None:
    """Estimate fixed Antigravity CLI system-prompt overhead per turn.

    Compares Round-0 prompt_tokens against expected direct prompt tokens (prompt char length / observed Gemini
    chars-per-token from OpenRouter gemini-4-neon.jsonl), falling back to our measured empty-prompt overhead (~5,890).
    """
    cpt = or_meta.get("median_chars_per_token")
    deltas = []
    if cpt:
        for t in turns:
            if t["round"] == 0 and t.get("first_prompt_chars") and t["prompt_tokens"]:
                est_direct = t["first_prompt_chars"] / cpt
                deltas.append(t["prompt_tokens"] - est_direct)
    if deltas:
        return max(0.0, statistics.median(deltas))
    return 5890.0


def matched_comparison(rows: list[dict], label: str, other_map: dict[tuple[str, int], bool], note: str) -> list[str]:
    pairs = [(r, other_map[r["task"], r["repeat"]]) for r in rows if (r["task"], r["repeat"]) in other_map]
    if not pairs:
        return []
    lines = [
        "",
        f"## Matched {label} comparison",
        "",
        note,
        "",
        f"| Cohort | Pairs | Neon XHigh passes | {label} passes | Only Neon passed | Only {label} passed |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for split in list(TARGET_SPLITS) + ["all"]:
        grp = [(r["strict_pass"], b) for r, b in pairs if split == "all" or r["split"] == split]
        if not grp:
            continue
        name = "All (Step 3 + Original)" if split == "all" else SPLITS[split]
        lines.append(
            f"| {name} | {len(grp)} | {sum(a for a, _ in grp)} | {sum(b for _, b in grp)} | "
            f"{sum(a and not b for a, b in grp)} | {sum(b and not a for a, b in grp)} |"
        )
    return lines


def load_opus_map() -> dict[tuple[str, int], bool]:
    path = ROOT / "outputs/runs/opus-5.5-cc.jsonl"
    if not path.exists():
        return {}
    out = {}
    with path.open() as fh:
        for line in fh:
            if not line.endswith("\n"):
                continue
            r = json.loads(line)
            if r["status"] in {"model_error", "task_error"} or "grader exception:" in r.get("grader_log", ""):
                continue
            if r.get("model_params", {}).get("backend") == "claude-code":
                out[r["task_id"], r["run"]] = bool(r["correct"])
    return out


def load_astra_map() -> dict[tuple[str, int], bool]:
    d = ROOT / "outputs/raw/astra-medium/runs"
    if not d.exists():
        return {}
    out = {}
    for p in d.glob("*.json"):
        try:
            r = json.loads(p.read_text())
            out[r["task_id"], r["run"]] = bool(r["correct"])
        except Exception:
            continue
    return out


def subgroup_report(rows: list[dict], cases: list[dict]) -> list[str]:
    metadata = {c["id"]: c for c in cases}
    groups = defaultdict(list)
    for r in rows:
        task = metadata[r["task"]]
        split = SPLITS[r["split"]]
        for dim in ("base_type", "kind"):
            groups[split, dim, task[dim]].append(r)
        for tag in task.get("variant_tags", []):
            if tag in {"core", "control", "case", "extra"}:
                groups[split, "role", tag].append(r)
    summary = []
    for (split, dim, cat), grp in sorted(groups.items()):
        passed = sum(r["strict_pass"] for r in grp)
        sr, lo, hi = wilson(passed, len(grp))
        times = [r["case_wall_s"] for r in grp]
        costs = [r["estimated_api_usd"] for r in grp]
        summary.append({
            "split": split,
            "dimension": dim,
            "category": cat,
            "tasks": len({r["task"] for r in grp}),
            "scored": len(grp),
            "passed": passed,
            "accuracy": round(sr, 4),
            "ci95_lo": round(lo, 4),
            "ci95_hi": round(hi, 4),
            "median_s": round(pct(times, 0.5), 2),
            "p95_s": round(pct(times, 0.95), 2),
            "mean_api_usd": round(statistics.mean(costs), 5),
        })
    write_csv("subgroups.csv", summary)

    lines = []
    step3_roles = [s for s in summary if s["split"] == "Step 3" and s["dimension"] == "role"]
    if step3_roles:
        lines += [
            "",
            "## Step 3 results by case role",
            "",
            "| Role | Strict passes / runs | Accuracy (95% CI) | Median case | Mean API est. |",
            "|---|---:|---:|---:|---:|",
        ]
        for s in step3_roles:
            lines.append(
                f"| {s['category']} | {s['passed']} / {s['scored']} | "
                f"{s['accuracy']:.1%} ({s['ci95_lo']:.1%}–{s['ci95_hi']:.1%}) | "
                f"{s['median_s']:.1f} s | ${s['mean_api_usd']:.4f} |"
            )

    by_kind = [s for s in summary if s["dimension"] == "kind"]
    if by_kind:
        lines += [
            "",
            "## Look-up vs action tasks",
            "",
            "| Cohort | Kind | Strict passes / runs | Accuracy (95% CI) | Median case |",
            "|---|---|---:|---:|---:|",
        ]
        for s in by_kind:
            lines.append(
                f"| {s['split']} | {s['category']} | {s['passed']} / {s['scored']} | "
                f"{s['accuracy']:.1%} ({s['ci95_lo']:.1%}–{s['ci95_hi']:.1%}) | {s['median_s']:.1f} s |"
            )

    lines += ["", "Full task-family (`base_type`) breakdowns are in `subgroups.csv`."]
    return lines


def export_jsonl(records: list[dict]):
    """Write a standard MedAgentBench JSONL snapshot of all completed runs."""
    out = OUT / "gemini-4-neon-xhigh-agy.jsonl"
    body = "\n".join(json.dumps(r, default=str) for r in records) + ("\n" if records else "")
    replace(out, body)


def save_study_report(content: str):
    metrics = ROOT / "outputs/metrics"
    metrics.mkdir(exist_ok=True)
    sub = OUT / "subgroups.csv"
    if sub.exists():
        replace(metrics / "neon_xhigh_subgroups.csv", sub.read_text())
    adapted = content.replace(
        "are in `subgroups.csv`.",
        "are in [neon_xhigh_subgroups.csv](neon_xhigh_subgroups.csv).",
    )
    replace(metrics / "neon_xhigh.md", adapted)


def report(export_runs_jsonl: bool = True) -> bool:
    cases = json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())
    splits = {c["id"]: c.get("split", "original") for c in cases}
    target_cases = [c for c in cases if c.get("split", "original") in TARGET_SPLITS]
    expected = {(c["id"], rep) for c in target_cases for rep in (1, 2, 3)}

    run_dir = OUT / "runs"
    if not run_dir.exists():
        return False

    first_start, last_finish = float("inf"), 0.0
    rows, turns, raw_records = [], [], []
    seen = set()
    by_split = defaultdict(list)
    outcomes = defaultdict(list)
    states = Counter()

    for p in sorted(run_dir.glob("*.json")):
        rec = json.loads(p.read_text())
        k = (rec["task_id"], rec["run"])
        if k in seen:
            continue
        seen.add(k)
        raw_records.append(rec)
        first_start = min(first_start, rec["started_at"])
        last_finish = max(last_finish, rec["finished_at"])

        first_prompt_chars = len(rec["history"][0]["content"]) if rec.get("history") else 0
        base = {"task": k[0], "repeat": k[1], "split": splits[k[0]]}
        details = []
        for s in rec["steps"]:
            m = s.get("meta") or {}
            u = m.get("usage") or {}
            uncached_in = int(u.get("uncached_input_tokens", s.get("prompt_tokens", 0)))
            cache_read = int(u.get("cache_read_tokens", 0))
            prompt_tok = int(u.get("prompt_tokens", uncached_in + cache_read))
            out_tok = int(u.get("output_tokens", s.get("completion_tokens", 0)))
            think_tok = int(u.get("thinking_tokens", s.get("reasoning_tokens", 0)))
            detail = {
                **base,
                "round": s["round"],
                "action": s["action"],
                "wall_s": round(float(m.get("latency_s", s.get("latency_s", 0.0))), 4),
                "model_duration_s": round(float(m.get("model_duration_s", 0.0)), 4),
                "agy_turn_s": round(float(m.get("agy_turn_s", 0.0)), 4),
                "prompt_tokens": prompt_tok,
                "uncached_input_tokens": uncached_in,
                "cached_input_tokens": cache_read,
                "output_tokens": out_tok,
                "reasoning_tokens": think_tok,
                "visible_output_tokens": max(0, out_tok - think_tok),
                "estimated_api_usd": float(m.get("api_estimate_usd", s.get("cost_usd", 0.0))),
                "estimated_uncached_usd": float(m.get("uncached_estimate_usd", 0.0)),
                "estimated_flex_usd": float(m.get("flex_estimate_usd", 0.0)),
                "first_prompt_chars": first_prompt_chars if s["round"] == 0 else 0,
            }
            details.append(detail)
        turns.extend(details)
        r = {
            **base,
            "strict_pass": bool(rec["correct"]),
            "status": rec["status"],
            "turns": len(details),
            "case_wall_s": round(float(rec["wall_s"]), 4),
            "end_to_end_s": round(float(rec.get("end_to_end_s", rec["wall_s"])), 4),
            "prompt_tokens": sum(t["prompt_tokens"] for t in details),
            "uncached_input_tokens": sum(t["uncached_input_tokens"] for t in details),
            "cached_input_tokens": sum(t["cached_input_tokens"] for t in details),
            "output_tokens": sum(t["output_tokens"] for t in details),
            "reasoning_tokens": sum(t["reasoning_tokens"] for t in details),
            "estimated_api_usd": round(sum(t["estimated_api_usd"] for t in details), 6),
            "estimated_uncached_usd": round(sum(t["estimated_uncached_usd"] for t in details), 6),
            "estimated_flex_usd": round(sum(t["estimated_flex_usd"] for t in details), 6),
        }
        rows.append(r)
        by_split[r["split"]].append(r)
        outcomes[k[0]].append(r["strict_pass"])
        states[r["status"]] += 1

    if not rows:
        return False

    write_csv("turns.csv", [{k: v for k, v in t.items() if k != "first_prompt_chars"} for t in turns])
    if export_runs_jsonl:
        export_jsonl(raw_records)

    total_planned = len(expected)
    or_rows, or_meta = openrouter_neon_steps12()
    overhead = estimate_cli_overhead(turns, or_meta)

    tot_prompt = sum(t["prompt_tokens"] for t in turns)
    tot_uncached_in = sum(t["uncached_input_tokens"] for t in turns)
    tot_cache = sum(t["cached_input_tokens"] for t in turns)
    tot_out = sum(t["output_tokens"] for t in turns)
    tot_think = sum(t["reasoning_tokens"] for t in turns)
    tot_vis = sum(t["visible_output_tokens"] for t in turns)
    tot_api_usd = sum(t["estimated_api_usd"] for t in turns)
    tot_uncached_usd = sum(t["estimated_uncached_usd"] for t in turns)
    tot_flex_usd = sum(t["estimated_flex_usd"] for t in turns)
    cache_rate = (tot_cache / tot_prompt) if tot_prompt else 0.0
    think_share = (tot_think / tot_out) if tot_out else 0.0

    # Direct benchmark API estimate (subtracting fixed CLI system-prompt overhead on each turn)
    direct_uncached_by_case: dict[tuple[str, int], float] = defaultdict(float)
    direct_cached_by_case: dict[tuple[str, int], float] = defaultdict(float)
    for t in turns:
        adj_prompt = max(0.0, t["prompt_tokens"] - (overhead or 0.0))
        adj_cache = min(t["cached_input_tokens"], adj_prompt)
        adj_uncached = max(0.0, adj_prompt - adj_cache)
        k_case = (t["task"], t["repeat"])
        direct_uncached_by_case[k_case] += (adj_prompt * RATE_INPUT + t["output_tokens"] * RATE_OUTPUT) / 1e6
        direct_cached_by_case[k_case] += (adj_uncached * RATE_INPUT + adj_cache * RATE_CACHE_READ + t["output_tokens"] * RATE_OUTPUT) / 1e6
    for r in rows:
        k_case = (r["task"], r["repeat"])
        r["direct_api_usd"] = round(direct_cached_by_case[k_case], 6)
        r["direct_uncached_usd"] = round(direct_uncached_by_case[k_case], 6)
    write_csv("cases.csv", rows)
    direct_uncached_usd = sum(direct_uncached_by_case.values())
    direct_cached_usd = sum(direct_cached_by_case.values())

    # Attempts outside score denominator
    attempts = []
    if (OUT / "attempts").exists():
        for f in (OUT / "attempts").glob("*.json"):
            try:
                attempts.append(json.loads(f.read_text()))
            except Exception:
                pass
    extra_usd = sum(float(t.get("api_estimate_usd", 0.0)) for a in attempts for t in a.get("turns", []))

    lines = [
        "# Gemini 4 Neon · extra-high reasoning (`agy` CLI)",
        "",
        f"Updated {datetime.now(UTC):%Y-%m-%d %H:%M UTC}. **{len(rows):,} of {total_planned:,}** planned Step 3 + Stanford repetitions scored.",
        "",
        "Each case runs in an isolated empty workspace through the Antigravity CLI (`gemini-4-neon-xhigh`, zero-tool `medagentbench` agent, strict permission denials) and is scored with the repository’s strict reference grader.",
        "",
        "| Cohort | Scored / planned | Strict passes | Accuracy (95% CI) | Median case | P95 case | API est. (cached mix) | API est. (uncached) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|",
    ]

    for split in list(TARGET_SPLITS) + ["all"]:
        grp = rows if split == "all" else by_split[split]
        target = total_planned if split == "all" else 3 * sum(v == split for v in splits.values())
        label = "All Neon XHigh (Step 3 + Original)" if split == "all" else SPLITS[split]
        if not grp:
            lines.append(f"| {label} | 0 / {target} | — | — | — | — | — | — |")
            continue
        passed = sum(r["strict_pass"] for r in grp)
        sr, lo, hi = wilson(passed, len(grp))
        wall = [r["case_wall_s"] for r in grp]
        c_api = sum(r["estimated_api_usd"] for r in grp)
        c_unc = sum(r["estimated_uncached_usd"] for r in grp)
        lines.append(
            f"| {label} | {len(grp)} / {target} | {passed} | {sr:.1%} ({lo:.1%}–{hi:.1%}) | "
            f"{pct(wall, 0.5):.1f} s | {pct(wall, 0.95):.1f} s | ${c_api:.2f} | ${c_unc:.2f} |"
        )

    if or_rows:
        or_ok = sum(bool(r["correct"]) for r in or_rows)
        or_cost = sum(float(r["totals"]["cost_usd"]) for r in or_rows)
        or_s1 = [r for r in or_rows if r.get("split") == "new_patient"]
        or_s2 = [r for r in or_rows if r.get("split") == "reworded"]
        lines += [
            "",
            "> **Existing OpenRouter Steps 1 & 2 (separate backend/effort):** `outputs/runs/gemini-4-neon.jsonl` has "
            f"{len(or_rows)}/180 runs (Step 1: {sum(r['correct'] for r in or_s1)}/{len(or_s1)}, "
            f"Step 2: {sum(r['correct'] for r in or_s2)}/{len(or_s2)}, actual OpenRouter spend **${or_cost:.2f}**). "
            "Because OpenRouter ran at default (`medium`) effort without CLI overhead, it is reported separately from this `xhigh` CLI run.",
        ]

    turn_wall = [t["wall_s"] for t in turns]
    model_dur = [t["model_duration_s"] for t in turns if t["model_duration_s"] > 0]
    complete3 = [s for s in outcomes.values() if len(s) == 3]

    lines += [
        "",
        "## Timing, tokens & API price estimates",
        "",
        f"- **Elapsed wall clock (first start → latest finish):** {(last_finish - first_start) / 60:.1f} min across {len(rows):,} cases and {len(turns):,} model turns ({len(turns)/len(rows):.2f} turns/case).",
        f"- **Latency:** turn wall {pct(turn_wall, 0.5):.2f} s median / {pct(turn_wall, 0.95):.2f} s p95"
        + (f" (model duration {pct(model_dur, 0.5):.2f} s median / {pct(model_dur, 0.95):.2f} s p95)" if model_dur else "")
        + f"; mean end-to-end case time (including CLI startup & grading) {statistics.mean(r['end_to_end_s'] for r in rows):.2f} s.",
        f"- **Tokens:** {tot_prompt:,} total input ({tot_uncached_in:,} uncached + {tot_cache:,} cache reads, **{cache_rate:.1%}** cache hit rate); "
        f"{tot_out:,} output tokens (**{tot_think:,}** thinking/reasoning = {think_share:.1%}, {tot_vis:,} visible text).",
        f"- **Mean tokens per case:** {tot_prompt/len(rows):,.0f} input ({tot_cache/len(rows):,.0f} cached), {tot_out/len(rows):,.0f} output ({tot_think/len(rows):,.0f} thinking).",
        "",
        "### Estimated API cost (as if billed on paid API)",
        "",
        f"Rates (`google/gemini-4-neon`, Google AI Studio / Vertex / OpenRouter standard paid tier, checked 2026-11-29): **${RATE_INPUT:.2f}/1M** uncached input, **${RATE_CACHE_READ:.2f}/1M** cached input read (95% discount), **${RATE_OUTPUT:.2f}/1M** output + internal reasoning tokens. Actual billed API spend for this run: **$0.00** (Antigravity subscription, `useG1Credits: false`).",
        "",
        "| Pricing basis | Scored runs cost | Mean / case | Projected full 1,095 runs |",
        "|---|---:|---:|---:|",
    ]

    # Cohort-stratified projection if both splits have started, else linear projection
    def project_val(field_fn):
        if all(by_split[s] for s in TARGET_SPLITS):
            return sum(
                statistics.mean(field_fn(r) for r in by_split[s]) * 3 * sum(v == s for v in splits.values())
                for s in TARGET_SPLITS
            )
        return statistics.mean(field_fn(r) for r in rows) * total_planned

    proj_api = project_val(lambda r: r["estimated_api_usd"])
    proj_unc = project_val(lambda r: r["estimated_uncached_usd"])
    proj_dir_cached = project_val(lambda r: r["direct_api_usd"])
    proj_dir_unc = project_val(lambda r: r["direct_uncached_usd"])
    proj_flex = project_val(lambda r: r["estimated_flex_usd"])

    lines += [
        f"| **Standard API (observed CLI cache mix)** | **${tot_api_usd:.2f}** | ${tot_api_usd/len(rows):.4f} | **${proj_api:.2f}** |",
        f"| Standard API (CLI token mix, uncached input) | ${tot_uncached_usd:.2f} | ${tot_uncached_usd/len(rows):.4f} | ${proj_unc:.2f} |",
        f"| Direct API est. (minus ~{overhead:,.0f} tok/turn CLI overhead, cached mix) | ${direct_cached_usd:.2f} | ${direct_cached_usd/len(rows):.4f} | ${proj_dir_cached:.2f} |",
        f"| Direct API est. (minus ~{overhead:,.0f} tok/turn CLI overhead, uncached) | ${direct_uncached_usd:.2f} | ${direct_uncached_usd/len(rows):.4f} | ${proj_dir_unc:.2f} |",
        f"| Batch / Flex API tier (50% off standard, cached mix) | ${tot_flex_usd:.2f} | ${tot_flex_usd/len(rows):.4f} | ${proj_flex:.2f} |",
    ]

    if attempts:
        lines += [
            "",
            f"Recorded {len(attempts)} interrupted/deferred attempt(s) outside the score denominator; their metered turns add **${extra_usd:.2f}** in estimated API cost.",
        ]

    # Quota telemetry
    qlog = OUT / "quota_log.jsonl"
    if qlog.exists():
        qentries = [json.loads(l) for l in qlog.read_text().splitlines() if l.strip()]
        valid_q = [q for q in qentries if "gemini_5h_remaining_pct" in q]
        if valid_q:
            q_first, q_last = valid_q[0], valid_q[-1]
            lines += [
                "",
                "## Antigravity subscription quota observed",
                "",
                f"- Start: 5-hour remaining **{q_first.get('gemini_5h_remaining_pct')}%**, weekly remaining **{q_first.get('gemini_weekly_remaining_pct')}%**.",
                f"- Latest: 5-hour remaining **{q_last.get('gemini_5h_remaining_pct')}%** (resets {q_last.get('gemini_5h_resets_at')}), "
                f"weekly remaining **{q_last.get('gemini_weekly_remaining_pct')}%** (resets {q_last.get('gemini_weekly_resets_at')}).",
            ]

    lines += [
        "",
        "## Outcomes & consistency",
        "",
        "- Statuses: " + ", ".join(f"{n} `{s}`" for s, n in sorted(states.items())) + ".",
    ]
    if complete3:
        all3 = sum(all(s) for s in complete3)
        mixed = sum(any(s) and not all(s) for s in complete3)
        zero3 = sum(not any(s) for s in complete3)
        lines.append(
            f"- 3-repeat consistency ({len(complete3)} tasks with all 3 reps): "
            f"**{all3}** passed all 3 ({all3/len(complete3):.1%}), **{mixed}** mixed/flaky ({mixed/len(complete3):.1%}), "
            f"**{zero3}** failed all 3 ({zero3/len(complete3):.1%})."
        )

    lines.extend(subgroup_report(rows, cases))
    lines.extend(
        matched_comparison(
            rows,
            "Opus 5.5 (Claude Code)",
            load_opus_map(),
            "Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs Claude Opus 5.5 (`high`, Claude Code).",
        )
    )
    lines.extend(
        matched_comparison(
            rows,
            "GPT-6.2 Astra (Codex)",
            load_astra_map(),
            "Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs GPT-6.2 Astra (`medium`, Codex).",
        )
    )

    content = "\n".join(lines) + "\n"
    replace(OUT / "findings.md", content)
    save_study_report(content)
    return seen >= expected


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--watch", action="store_true", help="Continuously refresh findings.md until all 1,095 runs complete")
    ap.add_argument("--interval", type=int, default=45, help="Watch refresh interval in seconds")
    args = ap.parse_args()
    while True:
        done = report()
        if done or not args.watch:
            break
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
