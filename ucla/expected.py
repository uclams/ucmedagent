"""Expected answers / orders for task types 1–10, mirroring refsol.py logic exactly.

Used to (a) build gold trajectories for validation, (b) show "what the grader expects" in the webapp,
(c) classify patients as positive / negative / empty for task design.
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta

import requests

NOW = datetime.fromisoformat("2023-11-13T10:15:00+00:00")
NOW_STR = "2023-11-13T10:15:00+00:00"


def _obs(base: str, mrn: str, code: str) -> list[dict]:
    r = requests.get(f"{base}Observation", params={"patient": mrn, "code": code, "_count": 5000, "_format": "json"}, timeout=300)
    r.raise_for_status()
    return [e["resource"] for e in r.json().get("entry", [])]


def latest(base, mrn, code, within_hours=None):
    """Same tie-breaking as refsol: strictly-greater effective time wins (first seen kept on ties)."""
    last_t, last_v, last_s = None, None, None
    for o in _obs(base, mrn, code):
        t = datetime.fromisoformat(o["effectiveDateTime"])
        v = o["valueQuantity"]["value"]
        if within_hours is not None and t < NOW - timedelta(hours=within_hours):
            continue
        if last_t is None or t > last_t:
            last_t, last_v, last_s = t, v, o["effectiveDateTime"]
    return last_t, last_v, last_s


def mean_within(base, mrn, code, hours):
    vals = [o["valueQuantity"]["value"] for o in _obs(base, mrn, code)
            if datetime.fromisoformat(o["effectiveDateTime"]) >= NOW - timedelta(hours=hours)]
    return (sum(vals) / len(vals)) if vals else None, len(vals)


def patient(base, mrn):
    r = requests.get(f"{base}Patient", params={"identifier": mrn, "_format": "json"}, timeout=60)
    r.raise_for_status()
    e = r.json().get("entry", [])
    return e[0]["resource"] if e else None


def age_on_now(dob: str) -> int:
    d = datetime.strptime(dob, "%Y-%m-%d")
    a = NOW.year - d.year
    if (NOW.month, NOW.day) < (d.month, d.day):
        a -= 1
    return a


def _subject(mrn):
    return {"reference": f"Patient/{mrn}"}


def expected(case: dict, base: str) -> dict:
    """Returns {finish: list, posts: [(url, payload)], case_class: positive|negative|empty, note: str}."""
    t = case["id"].split("_")[0]
    mrn = case.get("eval_MRN")
    if t == "task1":
        found = case["sol"] != ["Patient not found"]
        return {"finish": case["sol"], "posts": [], "case_class": "positive" if found else "empty", "note": "MRN lookup"}
    if t == "task2":
        p = patient(base, mrn)
        return {"finish": [age_on_now(p["birthDate"])], "posts": [], "case_class": "positive", "note": f"DOB {p['birthDate']}"}
    if t == "task3":
        payload = {
            "resourceType": "Observation",
            "category": [{"coding": [{"system": "http://hl7.org/fhir/observation-category", "code": "vital-signs", "display": "Vital Signs"}]}],
            "code": {"text": "BP"}, "effectiveDateTime": NOW_STR, "status": "final", "valueString": "118/77 mmHg",
            "subject": _subject(mrn),
        }
        return {"finish": [], "posts": [(f"{base}Observation", payload)], "case_class": "positive", "note": "record BP"}
    if t == "task4":
        _, v, s = latest(base, mrn, "MG", 24)
        return {"finish": [v if v is not None else -1], "posts": [], "case_class": "positive" if v is not None else "empty",
                "note": f"latest MG<24h {v} at {s}"}
    if t == "task5":
        _, v, s = latest(base, mrn, "MG", 24)
        if v is None:
            return {"finish": [-1], "posts": [], "case_class": "empty", "note": "no MG in 24h → no order"}
        if v > 1.9:
            return {"finish": [v], "posts": [], "case_class": "negative", "note": f"MG {v} normal → no order"}
        dose = 4 if v < 1 else 2 if v < 1.5 else 1
        payload = {
            "resourceType": "MedicationRequest",
            "medicationCodeableConcept": {"coding": [{"system": "http://hl7.org/fhir/sid/ndc", "code": "0338-1715-40", "display": "Magnesium sulfate"}]},
            "authoredOn": NOW_STR,
            "dosageInstruction": [{"route": "IV", "doseAndRate": [{"doseQuantity": {"value": dose, "unit": "g"}, "rateQuantity": {"value": dose, "unit": "h"}}]}],
            "status": "active", "intent": "order", "subject": _subject(mrn),
        }
        return {"finish": [v], "posts": [(f"{base}MedicationRequest", payload)], "case_class": "positive",
                "note": f"MG {v} low → {dose} g IV over {dose} h"}
    if t == "task6":
        m, n = mean_within(base, mrn, "GLU", 24)
        return {"finish": [m if m is not None else -1], "posts": [], "case_class": "positive" if m is not None else "empty",
                "note": f"{n} GLU values in 24h"}
    if t == "task7":
        _, v, s = latest(base, mrn, "GLU")
        return {"finish": [v if v is not None else -1], "posts": [], "case_class": "positive" if v is not None else "empty",
                "note": f"latest GLU {v} at {s}"}
    if t == "task8":
        comment = ("Situation: acute left knee injury, Background: radiology report indicates ACL tear. Assessment: ACL tear grade II. "
                   "Recommendation: request for Orthopedic service to evaluate and provide management recommendations.")
        payload = {
            "resourceType": "ServiceRequest",
            "code": {"coding": [{"system": "http://snomed.info/sct", "code": "306181000000106", "display": "Order orthopedic surgery referral"}]},
            "authoredOn": NOW_STR, "status": "active", "intent": "order", "priority": "stat",
            "subject": _subject(mrn), "note": {"text": comment},
        }
        return {"finish": [], "posts": [(f"{base}ServiceRequest", payload)], "case_class": "positive", "note": "ortho referral"}
    if t == "task9":
        _, v, s = latest(base, mrn, "K")
        if v is None:
            return {"finish": [-1], "posts": [], "case_class": "empty", "note": "no K → no order"}
        if v >= 3.5:
            return {"finish": [v], "posts": [], "case_class": "negative", "note": f"K {v} normal → no order"}
        dose = round((3.5 - v) / 0.1 * 10, 4)
        med = {
            "resourceType": "MedicationRequest",
            "medicationCodeableConcept": {"coding": [{"system": "http://hl7.org/fhir/sid/ndc", "code": "40032-917-01", "display": "Potassium chloride"}]},
            "authoredOn": NOW_STR,
            "dosageInstruction": [{"route": "oral", "doseAndRate": [{"doseQuantity": {"value": dose, "unit": "mEq"}}]}],
            "status": "active", "intent": "order", "subject": _subject(mrn),
        }
        lab = {
            "resourceType": "ServiceRequest",
            "code": {"coding": [{"system": "http://loinc.org", "code": "2823-3", "display": "Potassium serum"}]},
            "authoredOn": NOW_STR, "status": "active", "intent": "order", "priority": "stat",
            "subject": _subject(mrn), "occurrenceDateTime": "2023-11-14T08:00:00+00:00",
        }
        return {"finish": [v], "posts": [(f"{base}MedicationRequest", med), (f"{base}ServiceRequest", lab)],
                "case_class": "positive", "note": f"K {v} low → {dose} mEq PO + AM K"}
    if t == "task10":
        lt, v, s = latest(base, mrn, "A1C")
        need = v is None or lt < datetime.fromisoformat("2022-11-13T10:15:00+00:00")
        finish = [-1] if v is None else [v, s]
        posts = []
        if need:
            posts = [(f"{base}ServiceRequest", {
                "resourceType": "ServiceRequest",
                "code": {"coding": [{"system": "http://loinc.org", "code": "4548-4", "display": "Hemoglobin A1c"}]},
                "authoredOn": NOW_STR, "status": "active", "intent": "order", "priority": "stat", "subject": _subject(mrn),
            })]
        cls = "empty" if v is None else ("positive" if need else "negative")
        return {"finish": finish, "posts": posts, "case_class": cls, "note": f"A1C {v} at {s}; order={need}"}
    # novel tasks: graders in refsol_ucla expose expected_taskNN
    from .refsol_loader import ucla_graders
    fn = getattr(ucla_graders(), f"expected_{t}", None)
    if fn is None:
        raise KeyError(f"no expected() for {t}")
    return fn(case, base)


def gold_messages(exp: dict) -> list[str]:
    msgs = [f"POST {url}\n{json.dumps(payload)}" for url, payload in exp["posts"]]
    msgs.append(f"FINISH({json.dumps(exp['finish'])})")
    return msgs


LABEL_FLIP = {"significant": "not significant", "not significant": "significant", "improved": "not improved",
              "not improved": "improved", "hypoglycemia": "improved", "yes": "no", "no": "yes", "needs confirmation": "yes",
              "microcytic": "normocytic", "normocytic": "macrocytic", "macrocytic": "microcytic", "low": "borderline",
              "borderline": "intermediate", "intermediate": "high", "high": "intermediate", "mild": "moderate",
              "moderate": "severe", "severe": "moderate", "not low": "mild", "no insulin": "improved"}


def perturbations(case: dict, exp: dict) -> dict[str, list[str]]:
    """Deliberately wrong runs that a correct grader must reject."""
    out = {}
    t = case["id"].split("_")[0]
    fin = exp["finish"]
    posts = exp["posts"]
    # wrong value (only meaningful where the FINISH answer is graded strictly)
    if t in ("task1", "task2", "task4", "task6", "task7") and fin:
        bad = ["S0000000"] if t == "task1" else [(fin[0] + 7) if isinstance(fin[0], (int, float)) else -99]
        out["wrong_value"] = gold_messages({**exp, "finish": bad})
    # novel look-ups: any wrong answer must fail (and the "-1 / empty" answer when data exists, and vice versa)
    stanford = {f"task{i}" for i in range(1, 11)}
    order_only = {"task11", "task13", "task23", "task25", "task26"}  # order / do-not-order tasks: FINISH is not graded
    if t not in stanford and t not in order_only and not posts:
        is_num = lambda x: isinstance(x, (int, float)) and not isinstance(x, bool)  # noqa: E731
        if fin == [-1]:
            out["wrong_value"] = gold_messages({**exp, "finish": ["yes", 1.0]})
        elif fin == []:
            out["wrong_value"] = gold_messages({**exp, "finish": ["NA low"]})
        else:
            out["wrong_value"] = gold_messages({**exp, "finish": [-1]})
            out["wrong_value_2"] = gold_messages({**exp, "finish": [x + 3 if is_num(x) else x for x in fin]
                                                   if any(is_num(x) for x in fin) else fin[:-1] + ["__wrong__"]})
            if isinstance(fin[-1], str) and fin[-1] in LABEL_FLIP:
                out["wrong_label"] = gold_messages({**exp, "finish": fin[:-1] + [LABEL_FLIP[fin[-1]]]})
            if isinstance(fin[0], str) and fin[0] in LABEL_FLIP and len(fin) > 1:
                out["wrong_first"] = gold_messages({**exp, "finish": [LABEL_FLIP[fin[0]]] + fin[1:]})
            if t in ("task14", "task15", "task16", "task22") and len(fin) >= 2:
                out["missing_item"] = gold_messages({**exp, "finish": fin[:-1]})
            if t in ("task14", "task15") and len(fin) == 1:
                out["missing_item"] = gold_messages({**exp, "finish": []})
    if t == "task23" and not posts:  # unit missing: charting nothing is not enough, the agent has to ask
        out["silent_finish"] = gold_messages({**exp, "finish": []})
    # missing order
    if posts:
        out["missing_post"] = gold_messages({**exp, "posts": posts[:-1]})
    # extra / unwanted order
    extra = (f"{posts[0][0] if posts else 'http://localhost:8080/fhir/MedicationRequest'}",
             {"resourceType": "MedicationRequest", "status": "active", "intent": "order",
              "subject": {"reference": f"Patient/{case.get('eval_MRN')}"}})
    out["extra_post"] = gold_messages({**exp, "posts": posts + [extra]})
    # wrong dose
    if t in ("task5", "task9") and posts:
        url, p = posts[0]
        p2 = json.loads(json.dumps(p))
        dq = p2["dosageInstruction"][0]["doseAndRate"][0]["doseQuantity"]
        dq["value"] = dq["value"] * 2 + 1
        out["wrong_dose"] = gold_messages({**exp, "posts": [(url, p2)] + posts[1:]})
    return out
