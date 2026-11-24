"""Task / result converters shared by the CLI and the webapp export.

Canonical task format = benchmark JSON list (id, instruction, context, eval_MRN, sol?) plus UCLA metadata
fields (new_id, split, base_type, kind, variant_tags, author, reviewer, status, notes). Extra fields are
ignored by the agent loop and graders.

  python scripts/io_formats.py tasks-to-csv ucla/tasks/ucla_tasks_v1.json out.csv
  python scripts/io_formats.py tasks-from-csv in.csv ucla/tasks/ucla_tasks_v1.json
  python scripts/io_formats.py results-to-csv outputs/runs/*.jsonl results.csv
"""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

TASK_COLUMNS = ["new_id", "id", "split", "base_type", "kind", "instruction", "context", "eval_MRN", "sol",
                "variant_tags", "author", "reviewer", "status", "notes"]
LOOKUP_TYPES = {"task1", "task2", "task4", "task6", "task7", "task12", "task14", "task15", "task16", "task17", "task18", "task19", "task20", "task21", "task22"}
RESULT_COLUMNS = ["model_key", "model", "task_id", "split", "run", "status", "correct", "result", "n_steps",
                  "n_get", "n_post", "prompt_tokens", "completion_tokens", "cost_usd", "wall_s", "grader_log"]


def kind_of(task_id: str) -> str:
    return "lookup" if task_id.split("_")[0] in LOOKUP_TYPES else "action"


def tasks_to_rows(tasks: list[dict]) -> list[dict]:
    rows = []
    for t in tasks:
        r = {c: t.get(c, "") for c in TASK_COLUMNS}
        r["sol"] = json.dumps(t["sol"]) if "sol" in t else ""
        r["variant_tags"] = ";".join(t.get("variant_tags", []))
        r["base_type"] = t.get("base_type") or t["id"].split("_")[0]
        r["kind"] = t.get("kind") or kind_of(t["id"])
        rows.append(r)
    return rows


def rows_to_tasks(rows: list[dict]) -> tuple[list[dict], list[str]]:
    tasks, errors = [], []
    for i, r in enumerate(rows, start=2):
        r = {k.strip(): (v or "").strip() if isinstance(v, str) else v for k, v in r.items() if k}
        if not r.get("id"):
            errors.append(f"row {i}: missing id")
            continue
        t = {"id": r["id"], "instruction": r.get("instruction", ""), "context": r.get("context", "")}
        if r.get("eval_MRN"):
            t["eval_MRN"] = r["eval_MRN"]
        if r.get("sol"):
            try:
                t["sol"] = json.loads(r["sol"])
            except json.JSONDecodeError:
                errors.append(f"row {i} ({r['id']}): sol must be JSON, e.g. [\"S1234567\"]")
        for k in ("new_id", "split", "base_type", "kind", "author", "reviewer", "status", "notes"):
            if r.get(k):
                t[k] = r[k]
        if r.get("variant_tags"):
            t["variant_tags"] = [s for s in r["variant_tags"].split(";") if s]
        if not t["instruction"]:
            errors.append(f"row {i} ({r['id']}): empty instruction")
        tasks.append(t)
    return tasks, errors


def write_csv(path, rows, cols):
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def result_row(rec: dict) -> dict:
    steps = rec.get("steps", [])
    return {
        "model_key": rec.get("model_key"), "model": rec.get("model"), "task_id": rec["task_id"], "split": rec.get("split"),
        "run": rec["run"], "status": rec["status"], "correct": rec["correct"], "result": rec.get("result"),
        "n_steps": len(steps), "n_get": sum(s["action"] == "GET" for s in steps), "n_post": sum(s["action"] == "POST" for s in steps),
        "prompt_tokens": rec["totals"]["prompt_tokens"], "completion_tokens": rec["totals"]["completion_tokens"],
        "cost_usd": rec["totals"]["cost_usd"], "wall_s": round(rec.get("wall_s", 0), 2), "grader_log": rec.get("grader_log", ""),
    }


def main():
    cmd, *args = sys.argv[1:]
    if cmd == "tasks-to-csv":
        write_csv(args[1], tasks_to_rows(json.loads(Path(args[0]).read_text())), TASK_COLUMNS)
    elif cmd == "tasks-from-csv":
        with open(args[0], newline="") as f:
            tasks, errs = rows_to_tasks(list(csv.DictReader(f)))
        if errs:
            print("\n".join(errs))
            sys.exit(1)
        Path(args[1]).write_text(json.dumps(tasks, indent=1, ensure_ascii=False))
    elif cmd == "results-to-csv":
        rows = [result_row(json.loads(l)) for p in args[:-1] for l in Path(p).read_text().splitlines() if l.strip()]
        write_csv(args[-1], rows, RESULT_COLUMNS)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
