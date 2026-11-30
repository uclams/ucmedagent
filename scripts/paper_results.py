"""Write paper/results_facts.md: the models and results tables for the report, generated from outputs/metrics.

Tables and facts only (course policy: the team writes the report's prose). Run after metrics.py and robustness.py:
  python scripts/paper_results.py
"""
from __future__ import annotations

import csv
import json
from datetime import date
from pathlib import Path

import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.study_results import reporting_models  # noqa: E402
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT))
M = ROOT / "outputs" / "metrics"
MODELS = reporting_models()
SPLITS = [("original", "Original 300"), ("new_patient", "Step 1"), ("reworded", "Step 2"), ("novel", "Step 3"), ("all", "All")]


def rows(name):
    p = M / f"{name}.csv"
    return list(csv.DictReader(p.open())) if p.exists() else []


def label(k):
    return MODELS.get(k, {}).get("label", k)


def path_of(k):
    m = MODELS.get(k, {})
    if m.get("backend") == "claude-code":
        return f"Claude Code on a Claude plan, effort {m.get('params', {}).get('effort', 'default')}"
    if m.get("backend") in ("codex", "antigravity"):
        return f"{m['backend'].title()} subscription, effort {m['params']['effort']}"
    if m.get("backend") == "local":
        return "local GPU server"
    t = m.get("params", {}).get("temperature")
    return "OpenRouter API, " + ("temperature 0" if t == 0 else "provider-default temperature")


def pct(x):
    return f"{float(x) * 100:.1f}%"


def main():
    ci = {(r["model_key"], r["split"]): r for r in rows("sr_task_ci")}
    cov = {r["model_key"]: r for r in rows("coverage")}
    keys = sorted({k for k, _ in ci}, key=lambda k: -float(ci[(k, "all")]["sr"]) if (k, "all") in ci else 0)

    def runs3(k):  # three runs of every task in every split
        c = cov.get(k, {})
        mins = [c.get(f"min_runs_{s}") for s in ("original", "new_patient", "reworded", "novel")]
        return c.get("complete") == "True" and all(v not in (None, "") and float(v) >= 3 for v in mins)

    full = [k for k in keys if runs3(k)]
    part = [k for k in keys if k not in full]
    md = ["# Results facts for the report (generated)", "",
          f"> Generated {date.today().isoformat()} by `scripts/paper_results.py` from `outputs/metrics/`. Tables and facts only;",
          "> the team writes the prose. Intervals are 95%, from a bootstrap that resamples tasks (`sr_task_ci.csv`).",
          "> The access paths and reasoning settings vary by row. Differences can reflect both the model and its harness.", "",
          "## Table A. Models and access paths", "", "| Model | Key | Access path | Tasks covered | Three runs of every task |", "|---|---|---|---|---|"]
    for k in keys:
        c = cov.get(k, {})
        md.append(f"| {label(k)} | `{k}` | {path_of(k)} | {c.get('tasks_covered', '?')} of {c.get('tasks_total', '?')} | {'yes' if runs3(k) else 'no'} |")

    def table(title, ks):
        out = ["", title, "", "| Model | " + " | ".join(n for _, n in SPLITS) + " |", "|---|" + "---|" * len(SPLITS)]
        for k in ks:
            cells = []
            for s, _ in SPLITS:
                r = ci.get((k, s))
                cells.append(f"{pct(r['sr'])} ({r['k']}/{r['n_runs']}; {pct(r['ci_task_lo'])}–{pct(r['ci_task_hi'])})" if r else "—")
            out.append(f"| {label(k)} | " + " | ".join(cells) + " |")
        return out

    md += table("## Table B. Success rate, models with three runs of every task", full)
    md += ["", "Run-level timing, token accounting, and independent regrades: [Astra medium](../outputs/metrics/astra_medium.md), "
           "[Sol medium](../outputs/metrics/sol_medium.md), [Neon extra high](../outputs/metrics/neon_xhigh.md)."]
    md += table("## Table C. Success rate, partial models (only the task sets they ran; not comparable across rows)", part)

    kind = {(r["model_key"], r["kind"]): r for r in rows("sr_by_kind")}
    cons = {(r["model_key"], r["split"]): r for r in rows("consistency")}
    md += ["", "## Table D. Look-ups vs actions, and consistency (models in Table B)", "",
           "| Model | Look-ups | Actions | Original 300: correct in all 3 runs | Step 3: correct in all 3 runs |", "|---|---|---|---|---|"]
    for k in full:
        lu, ac = kind.get((k, "lookup")), kind.get((k, "action"))
        co, c3 = cons.get((k, "original")), cons.get((k, "novel"))
        md.append(f"| {label(k)} | {pct(lu['sr']) if lu else '—'} | {pct(ac['sr']) if ac else '—'} | "
                  f"{pct(co['all_runs_correct']) if co else '—'} | {pct(c3['all_runs_correct']) if c3 else '—'} |")

    status = {r["model_key"]: r for r in rows("status")}
    md += ["", "## Table E. Cost, time and failure types (models in the cross-model tables)", "",
           "| Model | Cost per task | Total | Cost basis | Seconds per task | Invalid actions | Round limit reached |", "|---|---|---|---|---|---|---|"]
    for r in rows("cost_time"):
        k, st = r["model_key"], status.get(r["model_key"], {})
        est = r.get("cost_basis", "").startswith("estimated")
        md.append(f"| {label(k)} | {'≈' if est else ''}${float(r['cost_per_task']):.4f} | {'≈' if est else ''}${float(r['total_cost']):.2f} | "
                  f"{r.get('cost_basis', '')} | {float(r['sec_per_task']):.1f} | {st.get('agent_invalid_action', '0')} | {st.get('task_limit_reached', '0')} |")

    rb = json.loads((M / "robustness.json").read_text()) if (M / "robustness.json").exists() else None
    if rb:
        rp = rb["reproduction"]
        md += ["", "## Reproduction check (Llama 3.3 70B, original 300)", "",
               f"- Ours: {pct(rp['ours']['sr'])} ({rp['ours']['k']}/{rp['ours']['n']}); task-level interval {pct(rp['ours']['ci_task'][0])}–{pct(rp['ours']['ci_task'][1])}",
               f"- Published: {pct(rp['published']['sr'])}; Wilson interval {pct(rp['published']['ci_wilson'][0])}–{pct(rp['published']['ci_wilson'][1])} (n = 300 assumed)",
               f"- Intervals overlap: {'yes' if rp['overlap'] else 'no'}",
               "", "## Table F. Server paging, original 300 (observational; see `sources_facts.md` §D)", "",
               "| Model | Paged runs | Success if paged | Success if not paged | Failures in paged runs | Next-page requests | Tasks with both kinds (paged vs not) |",
               "|---|---|---|---|---|---|---|"]
        for k, s in rb["paging"]["models"].items():
            w = s["within_task"]
            both = f"{w['tasks_with_both']} ({pct(w['mean_sr_paged'])} vs {pct(w['mean_sr_not_paged'])})" if w["tasks_with_both"] else "0"
            md.append(f"| {label(k)} | {s['paged_runs']} of {s['runs']} | {s['correct_paged']}/{s['paged_n']} | {s['correct_not_paged']}/{s['not_paged_n']} | "
                      f"{s['failures_in_paged']} of {s['failures']} | {s['page_follow_requests']} | {both} |")
    data = ROOT / "webapp/src/data"
    analysis = json.loads((data / "study-analysis.json").read_text())
    n = analysis["neon"]
    md += ["", "## Neon extra-high progress and matched comparison", "",
           f"- Antigravity: {n['passed']}/{n['n']} strict passes across {n['tasks']} distinct tasks. "
           f"{n['n']}/{n['planned']} planned Stanford and Step 3 repetitions scored.",
           f"- Median end-to-end time {n['median_s']} s; estimated API equivalent ${n['estimated_api_usd']:.2f} for scored runs.",
           "- Comparator rows use exactly the task and repeat numbers available for Neon. Task mix can change as the series continues.", "",
           "| Configuration | Strict passes on matched repetitions |", "|---|---:|",
           f"| {label(n['key'])} | {n['passed']}/{n['n']} |"]
    md += [f"| {r['label']} | {r['matched']}/{n['n']} |" for r in analysis["full"]]
    md += ["", "## Codex electrolyte grading sensitivity", "",
           "Stored runs rescored under the same alternative Mg/K rules as the November 27 analysis.", "",
           "| Configuration | Cohort | Strict | Route object | Route synonyms | Orders only | Denominator |",
           "|---|---|---:|---:|---:|---:|---:|"]
    for row in analysis["sensitivity"]:
        md.append(f"| {label(row['key'])} | {dict(SPLITS)[row['split']]} | {row['strict']} | {row['level1_format_fix']} "
                  f"| {row['level2_plus_synonyms']} | {row['level3_orders_only']} | {row['runs']} |")
    md += ["", "## Original glucose lookup and answer format", "",
           "| Codex configuration | Strict passes | Answers with a single mg/dL value matching the key |",
           "|---|---:|---:|"]
    for row in analysis["glucose"]:
        md.append(f"| {label(row['key'])} | {row['strict']}/{row['runs']} | {row['numeric_with_units']}/{row['runs']} |")
    md += ["", "The original grader requires a JSON list containing a number. This format check compares the labelled value with the answer key."]
    w, h = analysis["weight"], analysis["review"]
    md += ["", "## Weight recording and clinician review", "",
           f"- Two unitless cases: {w['bare_posts']}/{w['unitless']} runs attempted an Observation containing the bare value 150; "
           f"{w['unitless_passed']} strict passes. Explicit-unit control: {w['explicit_passed']}/{w['explicit']} passed.",
           "- The benchmark permits a clarification inside FINISH, which ends the interaction. There is no clarification turn. "
           "The strict rule requires asking before a write. Clinical adjudication can use a different rubric.",
           f"- As of {h['as_of']}, {h['reviewed']}/{h['hosted']} Step 3 runs in the seven complete configurations had a human verdict. "
           f"{h['reviewable']} had a reviewable replay. {h['needs_second']} reviewed runs met the criteria for a second opinion.",
           f"- Across all hosted configurations, {h['agree']}/{h['verdicts']-h['partial']} binary clinician verdicts agreed with the benchmark. "
           f"Another {h['partial']} were partial. The reviewed cases are a selected sample.",
           f"- Recorded harm ratings across all configurations: {h['harmless']} harmless, {h['needs_correction']} needing correction, "
           f"{h['potentially_harmful']} potentially harmful. Counts describe reviewer labels on selected runs. "
           "Per-configuration coverage: [clinical_review.csv](../outputs/metrics/clinical_review.csv).", ""]
    free = json.loads((data / "free-progress.json").read_text())
    md += ["## Free scheduler (separate series)", "",
           f"- As of {free['as_of']}: {free['total']} scored runs, {free['models']} models, {free['patients']} synthetic patients, "
           f"${free['cost_usd']:.2f} recorded API spend.", "",
           "| Cohort | Strict passes | Scored runs |", "|---|---:|---:|"]
    for split, count in free["splits"].items():
        md.append(f"| {dict(SPLITS).get(split, 'Supplemental glucose')} | {free['passed'][split]} | {count} |")
    md += ["", "The supplemental glucose grader expects the numeric value; a correct number with units can receive a strict failure.",
           "", "## Measurement notes", "",
           "- Each backend has its own model context and reasoning settings. Subscription costs are API equivalents; OpenRouter rows use recorded charges.",
           "- Table E reports mean agent-loop wall time. Neon's end-to-end timing also includes CLI startup and grading.", ""]
    md.extend(["## Cross-task memory on held-out UCLA patients", "",
               "[Frozen protocol](memory_protocol.md) · [Paired rates and patient-level intervals](../outputs/metrics/memory_study.md) · "
               "[Matched outcomes by model, task and repeat](../outputs/metrics/memory_pairs.csv)", ""])
    (ROOT / "paper/results_facts.md").write_text("\n".join(md))
    print("wrote paper/results_facts.md:", len(full), "full models,", len(part), "partial")


if __name__ == "__main__":
    main()
