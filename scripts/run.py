"""Run models × tasks × runs. Resumable, budget-guarded, one JSONL line per (model, task, run).

  python scripts/run.py --models haiku-5.5 --tasks combined --runs 3
  python scripts/run.py --pilot                       # 10 pilot tasks (task1_1..task10_1) × every model, 1 run
  python scripts/run.py --models gpt-4o --budget 25   # stop when cumulative spend in this output dir hits $25

Output: outputs/runs/<model_key>.jsonl
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import json
import sys
import threading
import time
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ucla.agent_loop import FHIR_API_BASE, ModelClient, run_case  # noqa: E402
from ucla.refsol_loader import grade, results_from_history  # noqa: E402

MODELS = json.loads((ROOT / "ucla" / "models.json").read_text())
TASK_FILES = {
    "original": ROOT / "benchmark/data/medagentbench/test_data_v2.json",
    "ucla": ROOT / "ucla/tasks/ucla_tasks_v1.json",
    "combined": ROOT / "ucla/tasks/combined_340.json",
}
OUT = ROOT / "outputs" / "runs"
PILOT_IDS = [f"task{i}_1" for i in range(1, 11)]
_lock = threading.Lock()


def load_tasks(name: str) -> list[dict]:
    p = TASK_FILES.get(name, Path(name))
    return json.loads(Path(p).read_text())


def done_keys(path: Path) -> tuple[set, float]:
    keys, spend = set(), 0.0
    if path.exists():
        for line in path.read_text().splitlines():
            if line.strip():
                r = json.loads(line)
                if r["status"] != "model_error":
                    keys.add((r["task_id"], r["run"]))
                spend += r["totals"]["cost_usd"]
    return keys, spend


def one(case, model_key, run):
    m = MODELS[model_key]
    client = ModelClient(m["openrouter_id"], m.get("params", {}))
    tr = run_case(case, client, run=run)
    g = grade(case, results_from_history(tr.history, tr.result, tr.status), FHIR_API_BASE)
    rec = asdict(tr)
    rec.update(model_key=model_key, model=m["openrouter_id"], correct=g["correct"], grader_log=g["grader_log"],
               totals=tr.totals(), split=case.get("split", "original"), finished_at=time.time())
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", nargs="*", default=list(MODELS))
    ap.add_argument("--tasks", default="combined")
    ap.add_argument("--ids", nargs="*")
    ap.add_argument("--runs", type=int, default=3)
    ap.add_argument("--pilot", action="store_true")
    ap.add_argument("--budget", type=float, default=None, help="USD cap per model file")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--tag", default="", help="suffix for output file, e.g. 'pilot'")
    a = ap.parse_args()
    from ucla.refsol_loader import refsol, ucla_graders, upstream_utils
    refsol(); ucla_graders(); upstream_utils()  # load graders once, before worker threads start

    tasks = load_tasks("original" if a.pilot else a.tasks)
    if a.pilot:
        tasks, a.runs, a.tag = [t for t in tasks if t["id"] in PILOT_IDS], 1, a.tag or "pilot"
    if a.ids:
        tasks = [t for t in tasks if t["id"] in a.ids]
    OUT.mkdir(parents=True, exist_ok=True)

    for mk in a.models:
        path = OUT / f"{mk}{'.' + a.tag if a.tag else ''}.jsonl"
        done, spend = done_keys(path)
        todo = [(c, r) for r in range(1, a.runs + 1) for c in tasks if (c["id"], r) not in done]
        print(f"[{mk}] {len(todo)} to run, {len(done)} done, spent ${spend:.2f}", flush=True)
        stop = threading.Event()
        n_ok = n = 0
        with cf.ThreadPoolExecutor(max_workers=MODELS[mk].get("workers", a.workers)) as ex:
            futs = {}
            for c, r in todo:
                futs[ex.submit(lambda c=c, r=r: None if stop.is_set() else one(c, mk, r))] = (c["id"], r)
            for f in cf.as_completed(futs):
                rec = f.result()
                if rec is None:
                    continue
                with _lock:
                    with path.open("a") as fh:
                        fh.write(json.dumps(rec, default=str) + "\n")
                    spend += rec["totals"]["cost_usd"]
                    n += 1
                    n_ok += rec["correct"]
                    print(f"[{mk}] {rec['task_id']} r{rec['run']} {rec['status']:<20} {'✓' if rec['correct'] else '✗'} "
                          f"${rec['totals']['cost_usd']:.4f}  acc {n_ok}/{n}  total ${spend:.2f}", flush=True)
                    if a.budget is not None and spend >= a.budget and not stop.is_set():
                        print(f"[{mk}] budget ${a.budget} reached — stopping new work", flush=True)
                        stop.set()


if __name__ == "__main__":
    main()
