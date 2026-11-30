"""Build the hosted comparison from distinct, scored repetitions of frozen tasks.

Run .venv/bin/python -m scripts.study_results. The exports contain counts and per-run scores without patient data.
"""
import csv
import json
import os
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPLITS = ("original", "new_patient", "reworded", "novel")
DIRECTORIES = {
    "gpt-6.2-astra-medium-codex": ("astra-medium", "GPT-6.2 Astra (Codex, medium)"),
    "gpt-6.2-sol-medium-codex": ("sol-medium", "GPT-6.2 Sol (Codex, medium)"),
    "gemini-4-neon-xhigh-agy": ("neon-xhigh", "Gemini 4 Neon (Antigravity, extra high)"),
}


def load_series(model, tasks, source_file=None):
    if model in DIRECTORIES and source_file is None:
        folder = ROOT / "outputs/raw" / DIRECTORIES[model][0] / "runs"
        records = (json.loads(p.read_bytes()) for p in sorted(folder.glob("*.json")))
    else:
        path = source_file or ROOT / "outputs/runs" / (model + ".jsonl")
        if not path.exists():
            return {}
        records = (json.loads(line) for line in path.open() if line.strip())
    latest = {}
    cutoff = float(os.environ.get("STUDY_CUTOFF", "inf"))
    for r in records:
        if isinstance(r.get("finished_at"), (int, float)) and r["finished_at"] > cutoff:
            continue
        task = tasks.get(r["task_id"])
        if not task or r["run"] not in (1, 2, 3) or r["status"] == "model_error" or r.get("graded") is False:
            continue
        if task["instruction"] not in "\n".join(h["content"] for h in r["history"][:4]):
            continue  # Retired task wording can share a task ID with its successor.
        if r["model_key"] != model or r["split"] != task["split"] or not isinstance(r["correct"], bool):
            raise ValueError(f"Unexpected record for {model}, {task['id']}")
        latest[r["task_id"], r["run"]] = r
    return latest


def reporting_models():
    registry = json.loads((ROOT / "ucla/models.json").read_bytes())
    for key, (_, label) in DIRECTORIES.items():
        codex = key.endswith("-codex")
        registry[key] = dict(label=label, group="frontier", openrouter_id=None,
                             backend="codex" if codex else "antigravity",
                             params={"effort": "medium" if codex else "xhigh"})
    return registry


def inputs():
    tasks = {t["id"]: t for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_bytes())}
    labels = {key: m["label"] for key, m in reporting_models().items()}
    return tasks, labels


def main():
    tasks, labels = inputs()
    target = Counter(t["split"] for t in tasks.values())
    models = []
    score_rows = []
    worklist = []
    for key, label in labels.items():
        runs = load_series(key, tasks)
        if not runs:
            continue
        for (tid, rep), r in sorted(runs.items()):
            score_rows.append([key, tid, r["split"], rep, r["correct"], r["status"],
                               "grader exception:" in (r.get("grader_log") or "").lower()])
        complete = len(runs) == 3 * len(tasks)
        is_neon_series = key == "gemini-4-neon-xhigh-agy"
        panel = "full comparison" if complete else "planned Neon extra-high" if is_neon_series else "optional extension"
        cohort_names = {"original": "Stanford", "new_patient": "Step 1", "reworded": "Step 2", "novel": "Step 3"}
        for tid, task in tasks.items():
            if is_neon_series and task["split"] not in ("original", "novel"):
                continue
            for rep in (1, 2, 3):
                record = runs.get((tid, rep))
                if record is None:
                    action = "missing planned run" if is_neon_series else "missing for optional full benchmark"
                elif "grader exception:" in (record.get("grader_log") or "").lower():
                    action = "audit existing strict failure"
                else:
                    continue
                worklist.append((key, cohort_names[task["split"]], rep, tid, panel, action))
        counts = Counter(r["split"] for r in runs.values())
        passes = Counter(r["split"] for r in runs.values() if r["correct"])
        exceptions = sum("grader exception:" in (r.get("grader_log") or "").lower() for r in runs.values())
        models.append(dict(key=key, label=label, complete=len(runs) == 3 * len(tasks),
                           n=len(runs), passed=sum(passes.values()), graderExceptions=exceptions,
                           splits={s: dict(n=counts[s], passed=passes[s]) for s in SPLITS}))
    models.sort(key=lambda r: (not r["complete"], -r["passed"] if r["complete"] else r["label"]))
    snapshot = dict(target={s: 3 * target[s] for s in SPLITS}, models=models)
    columns = ["model_key", "task_id", "split", "repetition", "strict_correct", "status", "grader_exception"]
    rows = [json.dumps(row, separators=(",", ":")) for row in [columns, *score_rows]]
    score_path = ROOT / "webapp/src/data/study-scores.json"
    if score_path.exists():
        previous = {tuple(row[:4]) for row in json.loads(score_path.read_bytes())[1:]}
        if previous.difference(tuple(row[:4]) for row in score_rows):
            raise ValueError("Local run archive does not cover the published snapshot; scores were not replaced")
    with (ROOT / "outputs/metrics/model_run_worklist.csv").open("w", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(["model_key", "cohort", "repetition", "task_id", "panel", "action"])
        writer.writerows(worklist)
    score_path.write_text("[\n" + ",\n".join(rows) + "\n]\n")
    (ROOT / "webapp/src/data/study-results.json").write_text(json.dumps(snapshot, indent=2) + "\n")


if __name__ == "__main__":
    main()
