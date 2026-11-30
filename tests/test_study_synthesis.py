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


def test_held_out_neon_baselines_match_the_full_benchmark():
    from scripts.study_results import NEON_MEDIUM

    scores = json.loads((DATA / "study-scores.json").read_text())[1:]
    baseline = {(tid, split, rep): ok for model, tid, split, rep, ok, *_ in scores if model == NEON_MEDIUM}
    pairs = json.loads((DATA / "memory-pairs.json").read_text())[1:]
    report = json.loads((DATA / "memory-study.json").read_text())
    paired = {(tid, split, rep): (a, b) for m, tid, split, rep, a, b in pairs if m == NEON_MEDIUM}
    primary = {(tid, split, rep) for m, tid, split, rep, _, _ in pairs if m == report["primary"]}
    assert len(baseline) == 1275
    assert paired.keys() == primary and len(paired) == report["held_out_tasks"] * report["repetitions"]
    assert all(baseline[key] == a for key, (a, _) in paired.items())
    result = report["models"][NEON_MEDIUM]["strata"]["all"]
    assert result["baseline"] == sum(a for a, _ in paired.values())
    assert result["memory"] == sum(b for _, b in paired.values())
    assert result["improved"] == sum(b and not a for a, b in paired.values())
    assert result["worsened"] == sum(a and not b for a, b in paired.values())
