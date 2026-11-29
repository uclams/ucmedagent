"""Build the hosted comparison from distinct, scored repetitions of frozen tasks.

Run .venv/bin/python -m scripts.study_results. The exports contain counts and per-run scores without patient data.
"""
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPLITS = ("original", "new_patient", "reworded", "novel")
DIRECTORIES = {
    "gpt-6.2-astra-medium-codex": ("astra-medium", "GPT-6.2 Astra (Codex, medium)"),
    "gpt-6.2-sol-medium-codex": ("sol-medium", "GPT-6.2 Sol (Codex, medium)"),
    "gemini-4-neon-xhigh-agy": ("neon-xhigh", "Gemini 4 Neon (Antigravity, extra high)"),
}


def load_series(model, tasks):
    if model in DIRECTORIES:
        folder = ROOT / "outputs/raw" / DIRECTORIES[model][0] / "runs"
        records = (json.loads(p.read_bytes()) for p in sorted(folder.glob("*.json")))
    else:
        path = ROOT / "outputs/runs" / (model + ".jsonl")
        if not path.exists():
            return {}
        records = (json.loads(line) for line in path.open() if line.strip())
    latest = {}
    for r in records:
        task = tasks.get(r["task_id"])
        if not task or r["run"] not in (1, 2, 3) or r["status"] == "model_error" or r.get("graded") is False:
            continue
        if task["instruction"] not in "\n".join(h["content"] for h in r["history"][:4]):
            continue  # Retired task wording can share a task ID with its successor.
        if r["model_key"] != model or r["split"] != task["split"] or not isinstance(r["correct"], bool):
            raise ValueError(f"Unexpected record for {model}, {task['id']}")
        latest[r["task_id"], r["run"]] = r
    return latest


def inputs():
    tasks = {t["id"]: t for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_bytes())}
    registry = json.loads((ROOT / "ucla/models.json").read_bytes())
    labels = {key: m["label"] for key, m in registry.items()}
    labels.update({k: v[1] for k, v in DIRECTORIES.items()})
    return tasks, labels


def main():
    tasks, labels = inputs()
    target = Counter(t["split"] for t in tasks.values())
    models = []
    score_rows = []
    for key, label in labels.items():
        runs = load_series(key, tasks)
        if not runs:
            continue
        for (tid, rep), r in sorted(runs.items()):
            score_rows.append([key, tid, r["split"], rep, r["correct"], r["status"],
                               "grader exception:" in (r.get("grader_log") or "").lower()])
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
    (ROOT / "webapp/src/data/study-scores.json").write_text("[\n" + ",\n".join(rows) + "\n]\n")
    (ROOT / "webapp/src/data/study-results.json").write_text(json.dumps(snapshot, indent=2) + "\n")


if __name__ == "__main__":
    main()
