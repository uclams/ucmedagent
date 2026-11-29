"""Re-grade stored runs with the current graders (no model calls, $0).

Use after a grader fix: the stored history is replayed through the same grader the runner uses, and `correct` and
`grader_log` are rewritten in place. A copy of each file is kept as outputs/runs/backup/<name>.<timestamp>.jsonl first.

  python scripts/regrade.py --models haiku-5.5 llama-3.3-70b --split novel
  python scripts/regrade.py --models gemma-4-26b --ids task12_v37 task12_v38 --dry-run
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ucla.agent_loop import FHIR_API_BASE  # noqa: E402
from ucla.refsol_loader import grade, results_from_history  # noqa: E402

RUNS = ROOT / "outputs" / "runs"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", nargs="+", required=True, help="model keys (file stems in outputs/runs)")
    ap.add_argument("--split", default=None, help="only tasks of this split (original, new_patient, reworded, novel)")
    ap.add_argument("--ids", nargs="*", default=None, help="only these task ids")
    ap.add_argument("--dry-run", action="store_true", help="report changes without writing")
    a = ap.parse_args()

    tasks = {t["id"]: t for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())}
    keep = {i for i, t in tasks.items() if (a.split is None or t.get("split", "original") == a.split) and (not a.ids or i in a.ids)}
    for mk in a.models:
        path = RUNS / f"{mk}.jsonl"
        lines = path.read_text().splitlines()
        out, n, flips, logs, ungraded = [], 0, [], 0, 0
        for line in lines:
            if not line.strip():
                continue
            r = json.loads(line)
            if r["task_id"] in keep and r["status"] != "model_error":
                g = grade(tasks[r["task_id"]], results_from_history(r["history"], r.get("result"), r["status"]), FHIR_API_BASE)
                n += 1
                first = r.pop("graded", True) is False  # recorded with run.py --no-grade: this is its first grading
                if bool(g["correct"]) != bool(r["correct"]) and not first:
                    flips.append(f"{r['task_id']} r{r['run']}: {r['correct']} → {g['correct']}")
                logs += first or (g["grader_log"] or "") != (r.get("grader_log") or "")
                ungraded += first
                r["correct"], r["grader_log"] = g["correct"], g["grader_log"]
            out.append(json.dumps(r, default=str))
        print(f"[{mk}] re-graded {n} runs ({ungraded} graded for the first time), {len(flips)} verdicts changed, "
              f"{logs} grader logs changed")
        for f in flips:
            print("   ", f)
        if (flips or logs) and not a.dry_run:
            backup = RUNS / "backup"
            backup.mkdir(exist_ok=True)
            shutil.copy2(path, backup / f"{mk}.{time.strftime('%Y%m%d-%H%M%S')}.jsonl")
            tmp = path.with_suffix(".jsonl.tmp")
            tmp.write_text("\n".join(out) + "\n")
            tmp.replace(path)


if __name__ == "__main__":
    main()
