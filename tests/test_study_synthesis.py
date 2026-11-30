"""The paper, site and matched comparison must describe the same scored attempts."""
import csv
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "webapp/src/data"
METRICS = ROOT / "outputs/metrics"


def test_paper_and_site_use_identical_run_membership():
    study = json.loads((DATA / "study-results.json").read_text())
    scores = json.loads((DATA / "study-scores.json").read_text())[1:]
    runs = defaultdict(dict)
    for key, tid, split, rep, ok, _, _exception in scores:
        assert (tid, rep) not in runs[key]
        runs[key][tid, rep] = split, ok
    full = set()
    expected_intervals = {}
    for m in study["models"]:
        series = runs[m["key"]]
        assert (len(series), sum(v[1] for v in series.values())) == (m["n"], m["passed"])
        expected_intervals[m["key"], "all"] = m["n"], m["passed"]
        for split, cohort in m["splits"].items():
            values = [ok for s, ok in series.values() if s == split]
            assert (len(values), sum(values)) == (cohort["n"], cohort["passed"])
            if values:
                expected_intervals[m["key"], split] = len(values), sum(values)
        if m["complete"]:
            assert {rep for _, rep in series} == {1, 2, 3}
            assert len(series) == 3 * len({tid for tid, _ in series}) == sum(study["target"].values())
            full.add(m["key"])
    with (METRICS / "sr_task_ci.csv").open() as f:
        assert {(r["model_key"], r["split"]): (int(r["n_runs"]), int(r["k"])) for r in csv.DictReader(f)} == expected_intervals
    with (METRICS / "sr_overall.csv").open() as f:
        assert {r["model_key"] for r in csv.DictReader(f)} == full
    analysis = json.loads((DATA / "study-analysis.json").read_text())
    assert {m["key"] for m in analysis["full"]} == full
    matched_keys = runs[analysis["neon"]["key"]].keys()
    assert len(matched_keys) == analysis["neon"]["n"]
    for m in analysis["full"]:
        assert sum(runs[m["key"]][pair][1] for pair in matched_keys) == m["matched"]
