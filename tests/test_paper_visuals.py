"""Reconcile the download files with the published per-run evidence."""

import csv
import json
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

import pytest

WEB = Path(__file__).resolve().parents[1] / "webapp"
FIG = WEB / "paper-figures"


@pytest.mark.parametrize("complete_only", [False, True])
def test_step3_download_counts(complete_only):
    table = json.loads((WEB / "src/data/step3-table.json").read_bytes())
    records = json.loads((WEB / "src/data/study-scores.json").read_bytes())[1:]
    counts = defaultdict(list)
    for key, task, split, _, passed, *_ in records:
        if split == "novel":
            for group in (task.partition("_")[0], "all"):
                counts[key, group].append(passed)
    selected = [
        (i, m)
        for i, m in enumerate(table["models"])
        if not complete_only or len(counts[m["key"], "all"]) == 3 * table["total"]["cases"]
    ]
    filename = "step3-full.csv" if complete_only else "step3.csv"
    with (FIG / filename).open() as handle:
        rows = list(csv.DictReader(handle))
    assert len(rows) == len(table["questions"]) + 1
    for row, question in zip(rows, [*table["questions"], table["total"]], strict=True):
        group = question.get("key", "all")
        assert (row["question_id"], row["question"], int(row["distinct_cases"])) == (
            group,
            question["label"],
            question["cases"],
        )
        pooled = []
        for index, model in selected:
            cases = counts[model["key"], group]
            pooled.extend(cases)
            assert question["cells"][index] == {"passed": sum(cases), "n": len(cases)}
            assert int(row[model["label"] + " | passed"]) == sum(cases)
            assert int(row[model["label"] + " | attempts"]) == len(cases)
        assert int(row["Pooled | passed"]) == sum(pooled)
        assert int(row["Pooled | attempts"]) == len(pooled)
        assert float(row["Pooled | percent"]) == round(100 * sum(pooled) / len(pooled), 2)


def test_figure_bundle_matches_downloads():
    with ZipFile(FIG / "paper-figures.zip") as bundle:
        files = [p for p in FIG.iterdir() if p.suffix in (".csv", ".png", ".svg")]
        assert set(bundle.namelist()) == {f"{p.stem}/{p.name}" for p in files}
        for file in files:
            assert bundle.read(f"{file.stem}/{file.name}") == file.read_bytes()
