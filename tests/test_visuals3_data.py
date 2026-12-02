"""Reconcile the /visuals3 data file with the published per-run evidence."""

import json
from collections import Counter
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / "webapp"
DATA = WEB / "src/data"


def load(name):
    return json.loads((DATA / name).read_bytes())


def test_counts_match_per_run_scores():
    v3 = load("visuals3.json")
    records = load("study-scores.json")[1:]
    published = {m["key"]: m for m in load("study-results.json")["models"] if m["complete"]}
    assert {m["key"] for m in v3["models"]} == set(published)
    for m in v3["models"]:
        runs = [r for r in records if r[0] == m["key"]]
        assert m["all"][:2] == [sum(r[4] for r in runs), len(runs)] == [published[m["key"]]["passed"], published[m["key"]]["n"]]
        for split, cell in m["splits"].items():
            assert cell[:2] == [sum(r[4] for r in runs if r[2] == split), sum(r[2] == split for r in runs)]
            assert cell[2] <= 100 * cell[0] / cell[1] <= cell[3]
        assert sum(m["kind"][k][0] for k in m["kind"]) == m["all"][0]
        per_case = Counter()
        for r in runs:
            per_case[r[1]] += r[4]
        assert v3["grid"][m["key"]] == "".join(str(per_case[case]) for case in v3["order"])
        assert m["cons"]["all"] == [sum(v == k for v in per_case.values()) for k in (3, 2, 1, 0)]


def test_task_families_cover_every_attempt():
    v3 = load("visuals3.json")
    assert sum(g["cases"] for g in v3["groups"]) == len(v3["order"]) == v3["design"]["cases"]
    for i, m in enumerate(v3["models"]):
        assert [sum(g["cells"][i][j] for g in v3["groups"]) for j in (0, 1)] == m["all"][:2]
