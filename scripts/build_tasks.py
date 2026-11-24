"""Build the UCLA task set (design v2, Nov 24: 30 new-patient + 30 reworded + novel core/extras).

  new_01–20  new patients (split design):
             types 1,2,3,8 → 8 demographics-only held-out patients (seeded sample)
             types 4,5,6,7,9,10 → the 2 held-out patients that have clinical data (one of each type each)
             instruction + context copied verbatim from the original template; ids taskN_uXX
  new_21–30  reworded: ucla/tasks/reworded.csv (team-editable) → ids taskN_rXX, paired with an original task's patient
  new_31–40  novel: ucla/tasks/novel.csv once physicians deliver (ids task11_…)

Writes ucla/tasks/ucla_tasks_v1.json, combined_340.json, manifest.csv
"""
from __future__ import annotations

import csv
import json
import random
import re
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.io_formats import TASK_COLUMNS, kind_of, rows_to_tasks, tasks_to_rows, write_csv  # noqa: E402

SEED = 2026
TASKS_DIR = ROOT / "ucla" / "tasks"
ORIG = json.loads((ROOT / "benchmark/data/medagentbench/test_data_v2.json").read_text())
TEMPLATE = {x["id"].split("_")[0]: x for x in ORIG if x["id"].endswith("_1")}
NO_DATA_TYPES = ["task1", "task2", "task3", "task8"]
DATA_TYPES = ["task4", "task5", "task6", "task7", "task9", "task10"]


def from_template(t: str, mrn: str, patient_row=None) -> dict:
    src = TEMPLATE[t]
    ins = src["instruction"].replace(src["eval_MRN"], mrn)
    case = {"instruction": ins, "context": src["context"], "eval_MRN": mrn}
    if t == "task1":
        name = f"{patient_row.given} {patient_row.family}"
        case["instruction"] = re.sub(r"name (.*?) and DOB of (\S+)\?", f"name {name} and DOB of {patient_row.birth_date}?", src["instruction"])
        case["sol"] = [mrn]
    return case


# Step 1 (Nov 24 outline): 10 original types × 3 unused patients = 30
# types 1,2,3,8 → 3 demographics-only held-out real patients each (seeded)
# types 4–10 → the 2 held-out real patients with charts + 1 synthetic patient (so "order needed" cases exist)
STEP1_SYNTHETIC = {"task4": "S9000002", "task5": "S9000001", "task6": "S9000004", "task7": "S9000021", "task9": "S9000003", "task10": "S9000004"}


def new_patient_tasks() -> list[dict]:
    pts = pd.read_csv(ROOT / "data/derived/patients.csv", keep_default_na=False)
    pts["used"] = pts["used"].astype(str) == "True"
    cov = pd.read_csv(ROOT / "data/derived/coverage_counts.csv")
    has_data = set(cov[cov.filter(like="n_").sum(axis=1) > 0].mrn)
    real = pts[~pts.mrn.str.startswith("S9")]
    held = real[~real.used]
    data_rich = sorted(set(held.mrn) & has_data)
    demo_only = held[~held.mrn.isin(has_data)].sort_values("mrn")
    rng = random.Random(SEED)
    picks = rng.sample(list(demo_only.itertuples(index=False)), 3 * len(NO_DATA_TYPES))
    out, k = [], 1

    def add(t, mrn, row, tags):
        nonlocal k
        out.append({"new_id": f"s1_{k:02d}", "id": f"{t}_u{k:02d}", **from_template(t, mrn, row), "split": "new_patient",
                    "base_type": t, "kind": kind_of(t), "variant_tags": ["step1"] + tags, "status": "Draft", "author": "pipeline"})
        k += 1

    for i, t in enumerate(NO_DATA_TYPES):
        for p in picks[3 * i:3 * i + 3]:
            add(t, p.mrn, p, ["demographics_only_patient"])
    for t in DATA_TYPES:
        for mrn in data_rich:
            add(t, mrn, None, ["real_patient_with_chart"])
        add(t, STEP1_SYNTHETIC[t], None, ["synthetic_patient"])
    return out


def reworded_tasks() -> list[dict]:
    p = TASKS_DIR / "reworded.csv"
    if not p.exists():
        return []
    with open(p, newline="") as f:
        tasks, errs = rows_to_tasks(list(csv.DictReader(f)))
    if errs:
        raise SystemExit("\n".join(errs))
    for t in tasks:
        t.setdefault("split", "reworded")
    return tasks


def novel_tasks() -> list[dict]:
    p = TASKS_DIR / "novel.csv"
    if not p.exists():
        return []
    with open(p, newline="") as f:
        tasks, errs = rows_to_tasks(list(csv.DictReader(f)))
    if errs:
        raise SystemExit("\n".join(errs))
    for t in tasks:
        t.setdefault("split", "novel")
    return tasks


def main():
    ucla = new_patient_tasks() + reworded_tasks() + novel_tasks()
    (TASKS_DIR / "ucla_tasks_v1.json").write_text(json.dumps(ucla, indent=1, ensure_ascii=False))
    orig = [{**x, "split": "original", "base_type": x["id"].split("_")[0], "kind": kind_of(x["id"])} for x in ORIG]
    (TASKS_DIR / "combined_340.json").write_text(json.dumps(orig + ucla, indent=1, ensure_ascii=False))
    write_csv(TASKS_DIR / "manifest.csv", tasks_to_rows(ucla), TASK_COLUMNS)
    by = pd.Series([t["split"] for t in ucla]).value_counts().to_dict()
    print(f"ucla tasks: {len(ucla)} {by}; combined: {len(orig) + len(ucla)}")


if __name__ == "__main__":
    main()
