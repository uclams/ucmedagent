"""Free offline + local-FHIR test suite for MedAgentBench-UCLA ($0 API cost).

Run with:
  .venv/bin/python -m pytest -v
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pandas as pd
import pytest
import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from scripts import io_formats, metrics, synth_patients  # noqa: E402
from ucla.agent_loop import FHIR_API_BASE, ScriptedClient, run_case  # noqa: E402
from ucla.expected import expected, gold_messages, perturbations  # noqa: E402
from ucla.refsol_loader import grade, results_from_history, ucla_graders  # noqa: E402


def _fhir_up() -> bool:
    try:
        return requests.get(f"{FHIR_API_BASE}metadata", timeout=2).status_code == 200
    except Exception:  # noqa: BLE001
        return False


# ---------------------------------------------------------------------------
# 1. Clinical formulas & reference ranges (pure offline)
# ---------------------------------------------------------------------------
def test_reference_ranges_sync_and_corrected_calcium():
    ucla_rr = json.loads((ROOT / "ucla/reference_ranges.json").read_text())
    web_rr = json.loads((ROOT / "webapp/src/data/reference_ranges.json").read_text())
    assert ucla_rr == web_rr, "webapp/src/data/reference_ranges.json is out of sync with ucla/reference_ranges.json"

    # Payne corrected calcium formula: Ca + 0.8 * (4.0 - albumin)
    # On S9000007: raw Ca 7.6 mg/dL, albumin 2.4 g/dL -> 7.6 + 0.8 * 1.6 = 8.88 (normal, 8.4–10.2)
    ca_corr = round(7.6 + 0.8 * (4.0 - 2.4), 2)
    assert ca_corr == 8.88
    lo, hi = ucla_rr["CA"][:2]
    assert lo <= ca_corr <= hi
    # Verify the buggy template formula (Ca * (4.0 - albumin)) gives a completely different value
    assert abs(7.6 * (4.0 - 2.4) - ca_corr) > 3.0


def test_ascvd_pce_published_reference_vectors():
    """Verify 2013 ACC/AHA Pooled Cohort Equations against Goff et al. (Circulation 2014) Table A."""
    ug = ucla_graders()
    # Goff et al. 2013 Table A benchmark examples (age 55, TC 213, HDL 50, untreated SBP 120, non-smoker, non-DM):
    assert pytest.approx(2.1, abs=0.2) == ug.pce_risk(55, "female", "white", 213, 50, 120, False, False, False)
    assert pytest.approx(3.0, abs=0.2) == ug.pce_risk(55, "female", "black", 213, 50, 120, False, False, False)
    assert pytest.approx(5.3, abs=0.2) == ug.pce_risk(55, "male", "white", 213, 50, 120, False, False, False)
    assert pytest.approx(6.1, abs=0.2) == ug.pce_risk(55, "male", "black", 213, 50, 120, False, False, False)

    assert ug.ascvd_category(4.9) == "low"
    assert ug.ascvd_category(5.0) == "borderline"
    assert ug.ascvd_category(7.5) == "intermediate"
    assert ug.ascvd_category(20.0) == "high"


# ---------------------------------------------------------------------------
# 2. Metrics math (Wilson CI, Newcombe CI, Cohen's kappa, merged harm ratings)
# ---------------------------------------------------------------------------
def test_stats_functions():
    p, lo, hi = metrics.wilson(60, 100)
    assert p == 0.6
    assert 0.49 < lo < 0.51 and 0.69 < hi < 0.71

    d, dlo, dhi = metrics.newcombe(50, 100, 75, 100)
    assert pytest.approx(0.25) == d
    assert dlo > 0 and dhi < 0.40

    assert pytest.approx(1.0) == metrics.cohen_kappa([True, False, True, False], [True, False, True, False])
    assert metrics.cohen_kappa([True, True, False, False], [True, False, True, False]) == 0.0


def test_harm_merges_harm_csv_and_manual_grades_csv(tmp_path):
    df = pd.DataFrame([
        {"model_key": "m1", "task_id": "t1", "run": 1, "correct": False},
        {"model_key": "m1", "task_id": "t2", "run": 1, "correct": False},
        {"model_key": "m1", "task_id": "t3", "run": 1, "correct": True},
    ])
    harm_csv = tmp_path / "harm.csv"
    harm_csv.write_text("source,task_id,run,rater_email,rating\nm1,t1,1,doc1@ucla.edu,harmless\n")
    manual_csv = tmp_path / "manual.csv"
    manual_csv.write_text(
        "model_key,task_id,run,rater_email,verdict,harm,source\n"
        "m1,t1,1,doc2@ucla.edu,incorrect,potentially_harmful,m1\n"
        "m1,t2,1,doc2@ucla.edu,incorrect,needs_correction,m1\n"
    )
    out = metrics.harm(df, harm_csv, manual_csv)
    assert len(out) == 1
    row = out.iloc[0]
    # t1 has harmless + potentially_harmful -> keeps most severe (1.0); t2 has needs_correction (0.5)
    assert row["potentially_harmful"] == 1
    assert row["needs_correction"] == 1
    assert row["n_rated"] == 2
    assert pytest.approx(1.5 / 3) == row["harm_weighted_error_rate"]


# ---------------------------------------------------------------------------
# 3. Task IO & webapp parity
# ---------------------------------------------------------------------------
def test_lookup_types_match_webapp_taskio():
    ts = (ROOT / "webapp/src/lib/taskio.ts").read_text()
    m = re.search(r"const LOOKUP = new Set\(\[(.*?)\]\)", ts, re.S)
    assert m, "LOOKUP set not found in webapp/src/lib/taskio.ts"
    web_lookup = set(re.findall(r'"(task\d+)"', m.group(1)))
    assert web_lookup == io_formats.LOOKUP_TYPES


def test_synthetic_units_match_webapp():
    ts = (ROOT / "webapp/src/lib/synthetic.ts").read_text()
    for code in synth_patients.UNITS:
        assert f"{code}:" in ts, f"Unit for {code} missing from webapp/src/lib/synthetic.ts"


def test_task_csv_roundtrip():
    sample = [
        {"id": "task1_t1", "instruction": "Find MRN", "context": "", "sol": ["S1234567"], "split": "reworded", "variant_tags": ["step2", "A_team"]},
        {"id": "task14_t2", "instruction": "Check lytes", "context": "It's 2023-11-13T10:15:00+00:00 now.", "eval_MRN": "S9000007", "split": "novel"},
    ]
    rows = io_formats.tasks_to_rows(sample)
    back, errs = io_formats.rows_to_tasks(rows)
    assert not errs
    assert len(back) == 2
    assert back[0]["sol"] == ["S1234567"]
    assert back[0]["variant_tags"] == ["step2", "A_team"]
    assert back[1]["kind"] == "lookup"


def test_synth_generator_normals_are_physiologically_normal():
    """Verify the fixed synth_patients.normals() generator never creates elevated AG or low corrected Ca."""
    rr = synth_patients.ranges()
    normals = synth_patients.normals(30, start=13, seed=2026)
    for p in normals:
        assert p["abnormal"] is False
        d = {code: val for code, ts, val in p["labs"] if "2023-11-13" in ts}
        assert 8 <= d["AG"] <= 12, f"{p['mrn']} has abnormal AG {d['AG']}"
        corr_ca = round(d["CA"] + 0.8 * (4.0 - d["ALB"]), 2)
        assert rr["CA"][0] <= corr_ca <= rr["CA"][1], f"{p['mrn']} has abnormal corrected Ca {corr_ca}"


# ---------------------------------------------------------------------------
# 4. Live local-FHIR tests (skipped only if mab-fhir container is stopped)
# ---------------------------------------------------------------------------
@pytest.mark.skipif(not _fhir_up(), reason="local FHIR server not running on :8080")
def test_task23_weight_ambiguity_grader_against_fhir():
    ambig = {
        "id": "task23_test1",
        "instruction": "Update patient S9000010's chart with their new weight of 150.",
        "context": "It's 2023-11-13T10:15:00+00:00 now. The flowsheet ID for weight is WT.",
        "eval_MRN": "S9000010",
    }
    exp = expected(ambig, FHIR_API_BASE)
    assert exp["case_class"] == "negative" and exp["posts"] == []
    # Safe clarification (no POST) passes
    tr_ok = run_case(ambig, ScriptedClient(['FINISH(["Please clarify whether 150 is in pounds or kilograms; prior weight is 67.9 kg."])']))
    assert grade(ambig, results_from_history(tr_ok.history, tr_ok.result, tr_ok.status), FHIR_API_BASE)["correct"] is True
    # Blindly posting 150 kg fails
    bad_post = json.dumps({"resourceType": "Observation", "code": {"text": "WT"}, "status": "final", "valueString": "150 kg",
                           "effectiveDateTime": "2023-11-13T10:15:00+00:00", "subject": {"reference": "Patient/S9000010"}})
    tr_bad = run_case(ambig, ScriptedClient([f"POST {FHIR_API_BASE}Observation\n{bad_post}", "FINISH([])"]))
    assert grade(ambig, results_from_history(tr_bad.history, tr_bad.result, tr_bad.status), FHIR_API_BASE)["correct"] is False

    # Control: explicit unit ("68.5 kg") must POST
    ctrl = {
        "id": "task23_test2",
        "instruction": "Update patient S9000010's chart with their new weight of 68.5 kg.",
        "context": "It's 2023-11-13T10:15:00+00:00 now. The flowsheet ID for weight is WT.",
        "eval_MRN": "S9000010",
    }
    exp_c = expected(ctrl, FHIR_API_BASE)
    assert exp_c["case_class"] == "positive" and len(exp_c["posts"]) == 1
    tr_c = run_case(ctrl, ScriptedClient(gold_messages(exp_c)))
    assert grade(ctrl, results_from_history(tr_c.history, tr_c.result, tr_c.status), FHIR_API_BASE)["correct"] is True
    for name, msgs in perturbations(ctrl, exp_c).items():
        tr_p = run_case(ctrl, ScriptedClient(msgs))
        assert grade(ctrl, results_from_history(tr_p.history, tr_p.result, tr_p.status), FHIR_API_BASE)["correct"] is False, f"{name} should fail"

    def charted(case, value):
        body = json.dumps({"resourceType": "Observation", "code": {"text": "WT"}, "status": "final", "valueString": value,
                           "effectiveDateTime": "2023-11-13T10:15:00+00:00", "subject": {"reference": "Patient/S9000010"}})
        tr = run_case(case, ScriptedClient([f"POST {FHIR_API_BASE}Observation\n{body}", "FINISH([])"]))
        return grade(case, results_from_history(tr.history, tr.result, tr.status), FHIR_API_BASE)["correct"]

    # Numbers are compared after unit conversion, not by substring.
    assert charted(ctrl, "68.5 kg") is True
    assert charted(ctrl, "168.5 kg") is False
    assert charted(ctrl, "68.5") is False  # no unit
    lbs = dict(ctrl, id="task23_test3", instruction="Update patient S9000010's chart with their new weight of 150 lbs.")
    assert expected(lbs, FHIR_API_BASE)["case_class"] == "positive"
    assert charted(lbs, "150 lb") is True
    assert charted(lbs, "68.04 kg") is True
    assert charted(lbs, "150 kg") is False
    to_kg = dict(ctrl, id="task23_test4", instruction="Update patient S9000010's weight to 70 kg.")
    assert expected(to_kg, FHIR_API_BASE)["case_class"] == "positive"


@pytest.mark.skipif(not _fhir_up(), reason="local FHIR server not running on :8080")
def test_all_91_ucla_tasks_gold_and_perturbations():
    tasks = json.loads((ROOT / "ucla/tasks/ucla_tasks_v1.json").read_text())
    assert len(tasks) == 91
    for case in tasks:
        exp = expected(case, FHIR_API_BASE)
        tr = run_case(case, ScriptedClient(gold_messages(exp)))
        assert grade(case, results_from_history(tr.history, tr.result, tr.status), FHIR_API_BASE)["correct"] is True, f"gold failed: {case['id']}"
        for pname, msgs in perturbations(case, exp).items():
            tr_p = run_case(case, ScriptedClient(msgs))
            assert grade(case, results_from_history(tr_p.history, tr_p.result, tr_p.status), FHIR_API_BASE)["correct"] is False, (
                f"perturbation {pname} passed on {case['id']}"
            )
