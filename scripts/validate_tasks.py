"""Validate a task file: schema + patient rules + grader behaviour.

For every task: build the gold run from ucla/expected.py, replay it through the same agent loop used
for models, and require the grader to return True; replay each perturbation and require False.

  python scripts/validate_tasks.py benchmark/data/medagentbench/test_data_v2.json
  python scripts/validate_tasks.py ucla/tasks/ucla_tasks_v1.json --new   # also enforce held-out patient rule
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ucla.agent_loop import FHIR_API_BASE, ScriptedClient, run_case  # noqa: E402
from ucla.expected import expected, gold_messages, perturbations, NOW_STR  # noqa: E402
from ucla.refsol_loader import grade, results_from_history  # noqa: E402
from scripts.fhir_inventory import used_mrns  # noqa: E402

REQUIRED = ("id", "instruction", "context")


def replay(case, msgs):
    tr = run_case(case, ScriptedClient(msgs))
    return grade(case, results_from_history(tr.history, tr.result, tr.status), FHIR_API_BASE)


def check_schema(case, new: bool, used: set) -> list[str]:
    errs = [f"missing {k}" for k in REQUIRED if k not in case]
    t = case["id"].split("_")[0]
    if not t.startswith("task"):
        errs.append("id must start with taskN_")
    if t != "task1" and not case.get("eval_MRN"):
        errs.append("missing eval_MRN")
    if t == "task1" and not case.get("sol"):
        errs.append("task1 requires sol")
    if t not in ("task1",) and NOW_STR not in case.get("context", ""):
        errs.append("context missing fixed clock")
    if new and case.get("split") == "new_patient":  # novel may use any chart; reworded is paired with originals
        mrns = {case.get("eval_MRN")} | {s for s in case.get("sol", []) if isinstance(s, str) and s.startswith("S")}
        bad = sorted(m for m in mrns if m and m in used)
        if bad:
            errs.append(f"uses original-benchmark patient(s) {bad}")
    return errs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("task_file")
    ap.add_argument("--new", action="store_true", help="enforce held-out patients")
    ap.add_argument("--ids", nargs="*")
    ap.add_argument("--out", default=None, help="write per-task report JSON")
    a = ap.parse_args()

    tasks = json.loads(Path(a.task_file).read_text())
    if a.ids:
        tasks = [t for t in tasks if t["id"] in a.ids]
    used = used_mrns(json.loads((ROOT / "benchmark/data/medagentbench/test_data_v2.json").read_text()))
    ids = [t["id"] for t in tasks]
    dupes = {i for i in ids if ids.count(i) > 1}
    report, n_fail = [], 0
    for case in tasks:
        row = {"id": case["id"], "errors": check_schema(case, a.new, used)}
        if case["id"] in dupes:
            row["errors"].append("duplicate id")
        try:
            exp = expected(case, FHIR_API_BASE)
            row["expected"] = {"finish": exp["finish"], "n_posts": len(exp["posts"]), "class": exp["case_class"], "note": exp["note"]}
            g = replay(case, gold_messages(exp))
            row["gold"] = g["correct"]
            if not g["correct"]:
                row["errors"].append(f"gold run graded False: {g['grader_log'][:200]}")
            row["perturbations"] = {}
            for name, msgs in perturbations(case, exp).items():
                p = replay(case, msgs)
                row["perturbations"][name] = p["correct"]
                if p["correct"]:
                    row["errors"].append(f"perturbation '{name}' graded True")
        except Exception as e:
            row["errors"].append(f"exception: {e!r}")
        n_fail += bool(row["errors"])
        status = "OK  " if not row["errors"] else "FAIL"
        print(f"{status} {case['id']:<14} {row.get('expected', {}).get('class', ''):<9} {'; '.join(row['errors'])}", flush=True)
        report.append(row)
    print(f"\n{len(tasks) - n_fail}/{len(tasks)} tasks pass")
    if a.out:
        Path(a.out).write_text(json.dumps(report, indent=1, default=str))
    sys.exit(1 if n_fail else 0)


if __name__ == "__main__":
    main()
