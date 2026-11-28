"""Check that an incomplete hosted replay cannot be interpreted as a missing action."""
import json

import pandas as pd

from scripts.export_web import GET_PREFIX, GET_SUFFIX
from scripts.metrics import eligible_verdicts
from scripts.steps12_release import project, sensitivity


def sample():
    mrn = "S9000021"
    lab = {"resourceType": "Observation", "id": f"syn-{mrn}-o01", "subject": {"reference": "Patient/" + mrn}}
    env = GET_PREFIX + json.dumps({"resourceType": "Bundle", "entry": [{"resource": lab}]}) + GET_SUFFIX
    row = dict(model_key="sample", task_id="task7_u24", run=2, status="completed", correct=False,
               split="new_patient", totals={}, wall_s=1, result='["92 mg/dL"]', steps=[
                   dict(round=0, action="GET", url="http://localhost:8080/fhir/Observation?patient=" + mrn,
                        fhir_ok=True, env_response=env, model_output="private scratchpad"),
                   dict(round=1, action="FINISH")])
    return row, mrn, {lab["id"]: lab}


def test_projection_preserves_unit_answer_and_drops_raw_history():
    row, mrn, chart = sample()
    hosted = project(row, mrn, chart)
    assert hosted["evidence"] == "synthetic_replay"
    assert hosted["result"] == row["result"]
    assert hosted["steps"][0]["read_ids"] == ["Observation/syn-S9000021-o01"]
    assert "private scratchpad" not in json.dumps(hosted) and "env_response" not in json.dumps(hosted)


def test_one_unverified_read_withholds_entire_replay():
    for change in ("response", "scope", "extra_text"):
        row, mrn, chart = sample()
        if change == "response":
            row["steps"][0]["env_response"] = row["steps"][0]["env_response"].replace("Patient/S9000021", "Patient/other")
        elif change == "scope":
            row["steps"][0]["url"] = "http://localhost:8080/fhir/Observation?patient=other"
        else:
            row["steps"][0]["url"] += "\nmodel-generated response"
        hosted = project(row, mrn, chart)
        assert hosted["evidence"] == "score_only" and hosted["result"] is None and hosted["steps"] == []


def test_orders_only_requires_an_actual_finish():
    row = {"history": [], "steps": [], "result": None, "status": "task_limit_reached"}
    assert sensitivity(row, 3).result is None
    assert sensitivity({**row, "result": "claimed"}, 3).result is None
    finished = {**row, "result": '["explained order"]', "status": "completed", "steps": [{"action": "FINISH"}]}
    assert sensitivity(finished, 3).result == "[]"


def test_pending_preference_preserves_eligible_individual_verdict():
    rows = pd.DataFrame({"model_key": ["a", "b"], "verdict_pending": [False, True], "preference_pending": [True, True]})
    assert eligible_verdicts(rows).model_key.tolist() == ["a"]
    assert len(eligible_verdicts(rows.drop(columns="verdict_pending"))) == 2
