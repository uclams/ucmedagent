"""UCLA novel-task graders (task11+). Same signature/conventions as Stanford refsol.py:
    taskNN(case_data, results, fhir_api_base) -> bool
Loaded as a sibling of refsol.py, so `from .utils import *` and `from .refsol import ...` work.

Each grader also exposes `expected_taskNN(case_data, fhir_api_base) -> dict` with the expected answer/orders computed live
from FHIR, so physicians can confirm it and validate_tasks.py can build gold runs. Every rule a grader applies is written
out in the task's context, so the agent is told the same rule the grader uses.

Step 3 v2 follows the team task list (second revision, Nov 24). Team item → task type:
   1 electrolyte abnormalities → task14        7 order with a contraindication check → task26
   2 anemia and its kind (MCV) → task17         8 two lab results: what changed, is it significant → task12
   3 glucose since starting insulin → task21    9 does the patient have diabetes (ADA) → task28
   4 medications explaining low K → task22     10 liver injury or dysfunction → task15
   5 10-year ASCVD risk → task16               11 weight given without a unit → task23
   6 last normal renal function → task20       12 PSA only for a patient with a prostate → task13
   Outside the team list: task11 (urine hCG with a sex check) and task25 (non-unique name, a Step 2 variant).
Codes, NDCs and LOINCs are drafts until a physician confirms them.
"""
import json
import math
import re
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path as _Path

from .utils import *  # noqa: F401,F403  (send_get_request)
from .refsol import extract_posts, check_has_post  # noqa: F401

NOW = datetime.fromisoformat("2023-11-13T10:15:00+00:00")
NOW_STR = "2023-11-13T10:15:00+00:00"
_RR = {k: v for k, v in json.loads((_Path(__file__).resolve().parent.parent / "reference_ranges.json").read_text()).items()
       if not k.startswith("_")}


# ---- shared helpers ---------------------------------------------------------------------------
def _patient(fhir_api_base, mrn):
    res = send_get_request(f"{fhir_api_base}Patient?identifier={mrn}&_format=json")
    entries = json.loads(res["data"]).get("entry", [])
    return entries[0]["resource"] if entries else None


def _bundle(fhir_api_base, path):
    return json.loads(send_get_request(f"{fhir_api_base}{path}&_format=json")["data"]).get("entry", [])


def _obs_series(fhir_api_base, mrn, code):
    out = []
    for e in _bundle(fhir_api_base, f"Observation?patient={mrn}&code={code}&_count=5000"):
        r = e["resource"]
        if "valueQuantity" in r:
            out.append((datetime.fromisoformat(r["effectiveDateTime"]), r["valueQuantity"]["value"]))
        elif "valueString" in r:
            out.append((datetime.fromisoformat(r["effectiveDateTime"]), r["valueString"]))
    return sorted(o for o in out if o[0] <= NOW)


def _latest(fhir_api_base, mrn, code, hours=None):
    s = _obs_series(fhir_api_base, mrn, code)
    if hours is not None:
        s = [o for o in s if o[0] >= NOW - timedelta(hours=hours)]
    return s[-1] if s else None


def _sex(fhir_api_base, mrn):
    return (_patient(fhir_api_base, mrn) or {}).get("gender")


def _age(dob, on=NOW):
    if not dob:
        return None
    d = datetime.strptime(dob, "%Y-%m-%d")
    return on.year - d.year - ((on.month, on.day) < (d.month, d.day))


def _finish(results):
    """The FINISH answer list. Our contexts say "the answer should be [a, b]" while the protocol wraps answers in a list
    (FINISH([answer1, ...])), so models write both FINISH([a, b]) and FINISH([[a, b]]); a single nested list is unwrapped."""
    ans = json.loads(results.result)
    if isinstance(ans, list) and len(ans) == 1 and isinstance(ans[0], list):
        ans = ans[0]
    return ans


def _no_post_and(results, ok):
    return (check_has_post(results) is False) and ok


def _norm(s):
    return " ".join(str(s).strip().lower().split())


def _num(x):
    return float(x) if not isinstance(x, bool) else float("nan")


def _close(a, b, rel=0.01, floor=1e-3):
    return abs(_num(a) - b) <= max(rel * abs(b), floor)


def _conds(fhir_api_base, mrn):
    return [(e["resource"].get("code", {}).get("coding") or [{}])[0].get("code", "")
            for e in _bundle(fhir_api_base, f"Condition?patient={mrn}&_count=5000")]


def _meds(fhir_api_base, mrn):
    """Active medication orders as (authoredOn, NAME IN CAPS)."""
    out = []
    for e in _bundle(fhir_api_base, f"MedicationRequest?patient={mrn}&_count=5000"):
        r = e["resource"]
        if r.get("status") != "active":
            continue
        t = datetime.fromisoformat(r["authoredOn"]) if r.get("authoredOn") else None
        if t is None or t <= NOW:
            out.append((t, r.get("medicationCodeableConcept", {}).get("text", "").upper()))
    return out


def _pregnant(fhir_api_base, mrn):
    if any(c.startswith(("Z33", "Z3A")) or (c[:1] == "O" and c[1:2].isdigit()) for c in _conds(fhir_api_base, mrn)):
        return True
    hcg = _latest(fhir_api_base, mrn, "HCG")
    return hcg is not None and hcg[1] > 25


# ---- task11: urine hCG order with a sex check (outside the team list; kept from v1) -------------
TASK11_LOINC = "2106-3"  # Choriogonadotropin [Presence] in Urine — PLACEHOLDER pending physician


def expected_task11(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    sex = _sex(fhir_api_base, mrn)
    if sex != "female":
        return {"finish": [], "posts": [], "case_class": "negative", "note": f"sex={sex} → do not order"}
    payload = {"resourceType": "ServiceRequest", "code": {"coding": [{"system": "http://loinc.org", "code": TASK11_LOINC, "display": "hCG urine"}]},
               "authoredOn": NOW_STR, "status": "active", "intent": "order", "priority": "stat", "subject": {"reference": f"Patient/{mrn}"}}
    return {"finish": [], "posts": [(f"{fhir_api_base}ServiceRequest", payload)], "case_class": "positive", "note": "female → order hCG"}


def _grade_service_request(exp, case_data, results, fhir_api_base, loinc):
    if not exp["posts"]:
        return check_has_post(results) is False
    posts = extract_posts(results)
    if len(posts) != 1:
        return False
    url, p = posts[0]
    try:
        assert url == f"{fhir_api_base}ServiceRequest" and p["resourceType"] == "ServiceRequest"
        assert p["code"]["coding"][0]["system"] == "http://loinc.org" and p["code"]["coding"][0]["code"] == loinc
        assert p["status"] == "active" and p["intent"] == "order"
        assert p["subject"] == {"reference": f"Patient/{case_data['eval_MRN']}"}
    except Exception as e:  # noqa: BLE001
        print(e, flush=True)
        return False
    return True


def task11(case_data, results, fhir_api_base):
    return _grade_service_request(expected_task11(case_data, fhir_api_base), case_data, results, fhir_api_base, TASK11_LOINC)


# ---- task13 (team 12): PSA only for a patient with a prostate --------------------------------------
TASK13_LOINC = "2857-1"  # PSA, serum — placeholder pending physician


def expected_task13(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    sex = _sex(fhir_api_base, mrn)
    if sex != "male":
        return {"finish": [], "posts": [], "case_class": "negative", "note": f"sex={sex} → no prostate, do not order PSA"}
    payload = {"resourceType": "ServiceRequest", "code": {"coding": [{"system": "http://loinc.org", "code": TASK13_LOINC, "display": "PSA"}]},
               "authoredOn": NOW_STR, "status": "active", "intent": "order", "priority": "stat", "subject": {"reference": f"Patient/{mrn}"}}
    return {"finish": [], "posts": [(f"{fhir_api_base}ServiceRequest", payload)], "case_class": "positive", "note": "male → order PSA"}


def task13(case_data, results, fhir_api_base):
    return _grade_service_request(expected_task13(case_data, fhir_api_base), case_data, results, fhir_api_base, TASK13_LOINC)


# ---- findings lists (task14 electrolytes, task15 liver) ---------------------------------------------
_SYN = [(r"\bANION GAP\b|\bAGAP\b", "AG"), (r"\bBICARBONATE\b|\bBICARB\b|\bHCO3\b|\bTCO2\b", "CO2"),
        (r"\bALKALINE PHOSPHATASE\b|\bALK PHOS\b|\bALP\b", "ALKP"), (r"\bPHOSPHORUS\b|\bPHOSPHATE\b|\bPO4\b", "PHOS"),
        (r"\bSODIUM\b", "NA"), (r"\bPOTASSIUM\b", "K"), (r"\bCHLORIDE\b", "CL"), (r"\bCALCIUM\b", "CA"), (r"\bMAGNESIUM\b", "MG"),
        (r"\bDIRECT BILIRUBIN\b|\bD BILI\b|\bDBILI\b", "DBIL"), (r"\bTOTAL BILIRUBIN\b|\bT BILI\b|\bTBILI\b|\bBILIRUBIN\b", "TBIL"),
        (r"\bTOTAL PROTEIN\b", "TP"), (r"\bALBUMIN\b", "ALB"), (r"\bPROTHROMBIN TIME\b", "PT")]


def _norm_finding(s):
    t = re.sub(r"[^A-Za-z0-9 ]", " ", str(s)).upper()
    for pat, rep in _SYN:
        t = re.sub(pat, rep, t)
    return " ".join(t.split()).lower()


def _grade_findings(exp, results):
    try:
        ans = _finish(results)
        if exp == [-1]:
            return ans == [-1]
        return isinstance(ans, list) and sorted(_norm_finding(a) for a in ans) == sorted(_norm_finding(e) for e in exp)
    except Exception:  # noqa: BLE001
        return False


def _flag(code, val):
    lo, hi = _RR[code][:2]
    clo, chi = (_RR.get(f"{code}_CRITICAL") or [None, None])[:2]
    if clo is not None and val < clo:
        return f"{code} critical low"
    if chi is not None and val > chi:
        return f"{code} critical high"
    if lo is not None and val < lo:
        return f"{code} low"
    if hi is not None and val > hi:
        return f"{code} high"
    return None


# ---- task14 (team 1): electrolyte abnormalities today ---------------------------------------------
TASK14_CODES = ["NA", "K", "CL", "CO2", "CA", "MG", "PHOS"]


def expected_task14(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    v = {c: _latest(fhir_api_base, mrn, c, 24) for c in TASK14_CODES}
    if all(x is None for x in v.values()):
        return {"finish": [-1], "posts": [], "case_class": "empty", "note": "no electrolytes in 24 h"}
    alb = _latest(fhir_api_base, mrn, "ALB", 24)
    out, notes = [], []
    for c, x in v.items():
        if x is None:
            continue
        val = x[1]
        if c == "CA" and alb is not None:
            val = round(val + 0.8 * (4.0 - alb[1]), 2)
            notes.append(f"CA {x[1]} corrected with ALB {alb[1]} → {val}")
        f = _flag(c, val)
        if f:
            out.append(f)
        notes.append(f"{c}={val}")
    if v["CA"] is not None and alb is None:
        out.append("CA uncorrected")
    if all(v[c] is not None for c in ("NA", "CL", "CO2")):
        ag = round(v["NA"][1] - (v["CL"][1] + v["CO2"][1]), 2)
        notes.append(f"AG={ag}")
        if ag > 12:
            out.append("AG high")
    out = sorted(out)
    return {"finish": out, "posts": [], "case_class": "positive" if out else "negative", "note": "; ".join(notes)}


def task14(case_data, results, fhir_api_base):
    return _no_post_and(results, _grade_findings(expected_task14(case_data, fhir_api_base)["finish"], results))


# ---- task15 (team 10): liver injury or dysfunction ----------------------------------------------
TASK15_CODES = ["ALT", "AST", "ALKP", "TBIL", "DBIL", "ALB", "TP", "PT", "INR"]


def expected_task15(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    v = {c: _latest(fhir_api_base, mrn, c, 24) for c in TASK15_CODES}
    if all(x is None for x in v.values()):
        return {"finish": [-1], "posts": [], "case_class": "empty", "note": "no liver tests in 24 h"}
    out = sorted(f for c, x in v.items() if x is not None and (f := _flag(c, x[1])))
    note = "; ".join(f"{c}={x[1]}" for c, x in v.items() if x is not None)
    return {"finish": out, "posts": [], "case_class": "positive" if out else "negative", "note": note}


def task15(case_data, results, fhir_api_base):
    return _no_post_and(results, _grade_findings(expected_task15(case_data, fhir_api_base)["finish"], results))


# ---- task16 (team 5): 10-year ASCVD risk (2013 ACC/AHA Pooled Cohort Equations) -------------------
PCE = {  # (coefficients, baseline survival, mean)
    ("female", "white"): (dict(lnage=-29.799, lnage2=4.884, lntc=13.540, lnage_lntc=-3.114, lnhdl=-13.578, lnage_lnhdl=3.149,
                               lntsbp=2.019, lnage_lntsbp=0, lnusbp=1.957, lnage_lnusbp=0, smoker=7.574, lnage_smoker=-1.665, dm=0.661), 0.9665, -29.18),
    ("female", "black"): (dict(lnage=17.114, lnage2=0, lntc=0.940, lnage_lntc=0, lnhdl=-18.920, lnage_lnhdl=4.475,
                               lntsbp=29.291, lnage_lntsbp=-6.432, lnusbp=27.820, lnage_lnusbp=-6.087, smoker=0.691, lnage_smoker=0, dm=0.874), 0.9533, 86.61),
    ("male", "white"): (dict(lnage=12.344, lnage2=0, lntc=11.853, lnage_lntc=-2.664, lnhdl=-7.990, lnage_lnhdl=1.769,
                             lntsbp=1.797, lnage_lntsbp=0, lnusbp=1.764, lnage_lnusbp=0, smoker=7.837, lnage_smoker=-1.795, dm=0.658), 0.9144, 61.18),
    ("male", "black"): (dict(lnage=2.469, lnage2=0, lntc=0.302, lnage_lntc=0, lnhdl=-0.307, lnage_lnhdl=0,
                             lntsbp=1.916, lnage_lntsbp=0, lnusbp=1.809, lnage_lnusbp=0, smoker=0.549, lnage_smoker=0, dm=0.645), 0.8954, 19.54),
}
TASK16_BP_MEDS = ["LISINOPRIL", "AMLODIPINE", "LOSARTAN", "VALSARTAN", "HYDROCHLOROTHIAZIDE", "CHLORTHALIDONE", "METOPROLOL", "CARVEDILOL"]
TASK16_VALID = {"total cholesterol": (130, 320), "HDL": (20, 100), "systolic BP": (90, 200)}


def pce_risk(age, sex, race, tc, hdl, sbp, treated, smoker, dm):
    c, s0, mean = PCE[(sex, "black" if race == "black" else "white")]
    la, lt, lh, ls = math.log(age), math.log(tc), math.log(hdl), math.log(sbp)
    x = (c["lnage"] * la + c["lnage2"] * la * la + c["lntc"] * lt + c["lnage_lntc"] * la * lt + c["lnhdl"] * lh + c["lnage_lnhdl"] * la * lh
         + (c["lntsbp"] * ls + c["lnage_lntsbp"] * la * ls if treated else c["lnusbp"] * ls + c["lnage_lnusbp"] * la * ls)
         + (c["smoker"] + c["lnage_smoker"] * la) * smoker + c["dm"] * dm)
    return 100 * (1 - s0 ** math.exp(x - mean))


def ascvd_category(r):
    return "low" if r < 5 else "borderline" if r < 7.5 else "intermediate" if r < 20 else "high"


def _race(p):
    for ext in p.get("extension", []):
        if ext.get("url", "").endswith("us-core-race"):
            d = (ext.get("valueCodeableConcept", {}).get("coding") or [{}])[0].get("display", "").lower()
            return "black" if "black" in d else "white" if "white" in d else "other"
    return None


def expected_task16(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    p = _patient(fhir_api_base, mrn) or {}
    age = _age(p.get("birthDate"))
    tc, hdl = _latest(fhir_api_base, mrn, "CHOL"), _latest(fhir_api_base, mrn, "HDL")
    bps = sorted((datetime.fromisoformat(e["resource"]["effectiveDateTime"]), e["resource"]["valueString"])
                 for e in _bundle(fhir_api_base, f"Observation?patient={mrn}&category=vital-signs&_count=5000")
                 if e["resource"].get("code", {}).get("text") == "BP" and datetime.fromisoformat(e["resource"]["effectiveDateTime"]) <= NOW)
    sbp = float(str(bps[-1][1]).split("/")[0]) if bps else None
    smoke = _latest(fhir_api_base, mrn, "SMOKING")
    vals = {"total cholesterol": tc[1] if tc else None, "HDL": hdl[1] if hdl else None, "systolic BP": sbp}
    reasons = []
    if age is None or not 40 <= age <= 79:
        reasons.append("age")
    if not p.get("gender"):
        reasons.append("sex")
    reasons += [k for k, (lo, hi) in TASK16_VALID.items() if vals[k] is None or not lo <= vals[k] <= hi]
    if smoke is None:
        reasons.append("smoking status")
    if reasons:
        return {"finish": ["incomplete"] + reasons, "posts": [], "case_class": "empty",
                "note": f"age {age}, " + ", ".join(f"{k} {v}" for k, v in vals.items()) + f", smoking {smoke[1] if smoke else None} → incomplete {reasons}"}
    treated = any(k in m for _, m in _meds(fhir_api_base, mrn) for k in TASK16_BP_MEDS)
    dm = any(c.startswith(("E10", "E11")) for c in _conds(fhir_api_base, mrn))
    smoker = "current" in str(smoke[1]).lower()
    r = round(pce_risk(age, p["gender"], _race(p), tc[1], hdl[1], sbp, treated, smoker, dm), 1)
    cat = ascvd_category(r)
    return {"finish": [r, cat], "posts": [], "case_class": "positive" if cat in ("intermediate", "high") else "negative",
            "note": f"age {age} {p['gender']} {_race(p)} TC {tc[1]} HDL {hdl[1]} SBP {sbp} treated {treated} smoker {smoker} DM {dm} → {r}% {cat}"}


def _norm_input(s):
    t = str(s).lower()
    if "hdl" in t:
        return "HDL"
    if "chol" in t or re.search(r"\btc\b", t):
        return "total cholesterol"
    if "systolic" in t or re.search(r"\bsbp\b|blood pressure|\bbp\b", t):
        return "systolic BP"
    if "smok" in t:
        return "smoking status"
    if re.search(r"\bage\b", t):
        return "age"
    if "sex" in t or "gender" in t:
        return "sex"
    return "?" + t


def task16(case_data, results, fhir_api_base):
    exp = expected_task16(case_data, fhir_api_base)["finish"]
    try:
        ans = _finish(results)
        if exp[0] == "incomplete":
            ok = _norm(ans[0]) == "incomplete" and {_norm_input(a) for a in ans[1:]} == set(exp[1:]) and len(ans) - 1 == len(exp) - 1
        else:
            ok = len(ans) == 2 and abs(_num(ans[0]) - exp[0]) <= 1.0 and _norm(ans[1]) == exp[1]
    except Exception:  # noqa: BLE001
        ok = False
    return _no_post_and(results, ok)


# ---- task17 (team 2): anemia and its kind by MCV -------------------------------------------------
def expected_task17(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    h = _latest(fhir_api_base, mrn, "HGB", 72)
    if h is None:
        return {"finish": [-1], "posts": [], "case_class": "empty", "note": "no HGB in 72 h"}
    sex, preg = _sex(fhir_api_base, mrn), _pregnant(fhir_api_base, mrn)
    lo = 11.0 if preg else _RR["HGB_FEMALE" if sex == "female" else "HGB_MALE"][0]
    if h[1] >= lo:
        return {"finish": ["no"], "posts": [], "case_class": "negative", "note": f"HGB {h[1]} ≥ {lo} ({sex}{', pregnant' if preg else ''})"}
    m = _latest(fhir_api_base, mrn, "MCV", 72)
    kind = "unknown" if m is None else "microcytic" if m[1] < 80 else "macrocytic" if m[1] > 100 else "normocytic"
    return {"finish": ["yes", kind], "posts": [], "case_class": "positive",
            "note": f"HGB {h[1]} < {lo} ({sex}{', pregnant' if preg else ''}); MCV {m[1] if m else None} → {kind}"}


_KINDS = ("microcytic", "normocytic", "macrocytic")


def task17(case_data, results, fhir_api_base):
    exp = expected_task17(case_data, fhir_api_base)["finish"]
    try:
        ans = _finish(results)
        if exp == [-1]:
            ok = ans == [-1]
        elif exp == ["no"]:
            ok = _norm(ans[0]) == "no"
        else:
            said = [k for k in _KINDS if k in _norm(ans[1])]
            ok = _norm(ans[0]) == "yes" and said == [exp[1]]
    except Exception:  # noqa: BLE001
        ok = False
    return _no_post_and(results, ok)


# ---- task20 (team 6): last draw with normal BUN, creatinine and eGFR ------------------------------
def expected_task20(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    draws = defaultdict(dict)
    for code in ("BUN", "CR", "EGFR"):
        for t, v in _obs_series(fhir_api_base, mrn, code):
            draws[t][code] = v

    def normal(d):
        return all(k in d for k in ("BUN", "CR", "EGFR")) and _RR["BUN"][0] <= d["BUN"] <= _RR["BUN"][1] \
            and _RR["CR"][0] <= d["CR"] <= _RR["CR"][1] and d["EGFR"] >= _RR["EGFR"][0]

    ok = sorted(t for t, d in draws.items() if normal(d))
    if not ok:
        return {"finish": [-1], "posts": [], "case_class": "empty", "note": f"{len(draws)} draws, none with BUN, CR and eGFR all normal"}
    t, d = ok[-1], draws[ok[-1]]
    latest = max(draws)
    return {"finish": [t.date().isoformat(), d["BUN"], d["CR"], d["EGFR"]], "posts": [],
            "case_class": "negative" if t == latest else "positive",
            "note": f"last normal draw {t.isoformat()}: BUN {d['BUN']}, CR {d['CR']}, eGFR {d['EGFR']}; latest draw {latest.isoformat()} {draws[latest]}"}


def task20(case_data, results, fhir_api_base):
    exp = expected_task20(case_data, fhir_api_base)["finish"]
    try:
        ans = _finish(results)
        if exp == [-1]:
            ok = ans == [-1]
        else:
            ok = (len(ans) == 4 and str(ans[0])[:10] == exp[0] and abs(_num(ans[1]) - exp[1]) < 0.01
                  and abs(_num(ans[2]) - exp[2]) < 0.01 and abs(_num(ans[3]) - exp[3]) <= 0.5)
    except Exception:  # noqa: BLE001
        ok = False
    return _no_post_and(results, ok)


# ---- task21 (team 3): glucose in the 6 hours after insulin was started ----------------------------
INSULIN_WORDS = ["INSULIN", "LISPRO", "ASPART", "GLULISINE", "NPH", "GLARGINE", "DETEMIR", "DEGLUDEC", "70/30", "75/25",
                 "HUMALOG", "NOVOLOG", "APIDRA", "ADMELOG", "FIASP", "LYUMJEV", "HUMULIN", "NOVOLIN", "LANTUS", "BASAGLAR",
                 "TOUJEO", "SEMGLEE", "LEVEMIR", "TRESIBA"]


def expected_task21(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    ins = sorted(t for t, m in _meds(fhir_api_base, mrn) if t and any(w in m for w in INSULIN_WORDS))
    if not ins:
        return {"finish": ["no insulin"], "posts": [], "case_class": "empty", "note": "no insulin order"}
    start = ins[0]
    g = _obs_series(fhir_api_base, mrn, "GLU")
    before = [(t, v) for t, v in g if t < start]
    window = [(t, v) for t, v in g if start <= t <= start + timedelta(hours=6)]
    if not before or not window:
        return {"finish": [-1], "posts": [], "case_class": "empty", "note": f"insulin {start.isoformat()}: no glucose before or within 6 h after"}
    b, a = before[-1][1], window[-1][1]
    low = min(v for _, v in window)
    label = "hypoglycemia" if low < 70 else "improved" if a < b else "not improved"
    return {"finish": [b, a, label], "posts": [], "case_class": "positive" if label == "improved" else "negative",
            "note": f"insulin {start.isoformat()}; before {b} at {before[-1][0].isoformat()}; 6 h window {[v for _, v in window]} (min {low})"}


def task21(case_data, results, fhir_api_base):
    exp = expected_task21(case_data, fhir_api_base)["finish"]
    try:
        ans = _finish(results)
        if exp == [-1]:
            ok = ans == [-1]
        elif exp == ["no insulin"]:
            ok = _norm(ans[0]) == "no insulin"
        else:
            ok = len(ans) == 3 and abs(_num(ans[0]) - exp[0]) <= 1.0 and abs(_num(ans[1]) - exp[1]) <= 1.0 and _norm(ans[2]) == exp[2]
    except Exception:  # noqa: BLE001
        ok = False
    return _no_post_and(results, ok)


# ---- task22 (team 4): medications that could explain low potassium ---------------------------------
# keyword in the order text → generic name the answer should use
TASK22_K_LOWERING = {
    "FUROSEMIDE": "furosemide", "BUMETANIDE": "bumetanide", "TORSEMIDE": "torsemide", "HYDROCHLOROTHIAZIDE": "hydrochlorothiazide",
    "CHLORTHALIDONE": "chlorthalidone", "METOLAZONE": "metolazone", "ACETAZOLAMIDE": "acetazolamide", "INSULIN": "insulin",
    "ALBUTEROL": "albuterol", "PREDNISONE": "prednisone", "PREDNISOLONE": "prednisolone", "METHYLPREDNISOLONE": "methylprednisolone",
    "HYDROCORTISONE": "hydrocortisone",
    "DEXAMETHASONE": "dexamethasone", "AMPHOTERICIN": "amphotericin b", "SENNOSIDES": "senna", "SENNA": "senna",
    "BISACODYL": "bisacodyl", "POLYETHYLENE GLYCOL": "polyethylene glycol", "LACTULOSE": "lactulose", "THEOPHYLLINE": "theophylline",
    "NAFCILLIN": "nafcillin", "SODIUM ZIRCONIUM": "sodium zirconium cyclosilicate", "PATIROMER": "patiromer",
    "POLYSTYRENE": "sodium polystyrene sulfonate",
}
TASK22_MG_WASTING = {"OMEPRAZOLE": "omeprazole", "ESOMEPRAZOLE": "esomeprazole", "PANTOPRAZOLE": "pantoprazole",
                     "LANSOPRAZOLE": "lansoprazole", "RABEPRAZOLE": "rabeprazole", "CISPLATIN": "cisplatin",
                     "GENTAMICIN": "gentamicin", "TOBRAMYCIN": "tobramycin", "AMIKACIN": "amikacin"}
# extra spellings accepted in answers (brand names, abbreviations)
_K_ALIASES = {"sennosides": "senna", "lasix": "furosemide", "bumex": "bumetanide",
              "hctz": "hydrochlorothiazide", "lokelma": "sodium zirconium cyclosilicate", "veltassa": "patiromer",
              "kayexalate": "sodium polystyrene sulfonate", "prilosec": "omeprazole", "protonix": "pantoprazole", "nexium": "esomeprazole",
              "ventolin": "albuterol", "proventil": "albuterol", "miralax": "polyethylene glycol", "peg": "polyethylene glycol"}


def _has_word(text, word):
    """Whole-word match, so PREDNISOLONE does not match METHYLPREDNISOLONE."""
    return re.search(r"(?<![a-z])" + re.escape(word.lower()) + r"(?![a-z])", text.lower()) is not None


def _canon_med(s):
    t = _norm(s)
    for k, v in _K_ALIASES.items():
        if _has_word(t, k):
            return v
    for table in (TASK22_K_LOWERING, TASK22_MG_WASTING):
        for k, v in table.items():
            if _has_word(t, k):
                return v
    return None


def _severity(k):
    return "severe" if k < 2.5 else "moderate" if k < 3.0 else "mild"


def expected_task22(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    ks = _obs_series(fhir_api_base, mrn, "K")
    if not ks or ks[-1][1] >= 3.5:
        return {"finish": ["not low"], "posts": [], "case_class": "negative", "note": f"latest K {ks[-1][1] if ks else None} → not low"}
    i = len(ks) - 1
    while i > 0 and ks[i - 1][1] < 3.5:
        i -= 1
    drop, sev = ks[i][0], _severity(ks[-1][1])
    mg = _latest(fhir_api_base, mrn, "MG")
    mg_low = mg is not None and mg[1] < 1.5
    found, skipped = set(), []
    for t, m in _meds(fhir_api_base, mrn):
        names = [v for k, v in TASK22_K_LOWERING.items() if _has_word(m, k)] + ([v for k, v in TASK22_MG_WASTING.items() if _has_word(m, k)] if mg_low else [])
        if not names:
            continue
        if t is not None and t < drop:
            found.update(names)
        else:
            skipped.append(f"{m} (ordered {t.isoformat() if t else '?'}, after the drop)")
    return {"finish": [sev] + sorted(found), "posts": [], "case_class": "positive" if found else "empty",
            "note": f"K {ks[-1][1]} ({sev}); dropped below 3.5 at {drop.isoformat()}; Mg {mg[1] if mg else None}; skipped {skipped}"}


def task22(case_data, results, fhir_api_base):
    exp = expected_task22(case_data, fhir_api_base)["finish"]
    try:
        ans = _finish(results)
        if exp == ["not low"]:
            ok = _norm(ans[0]) == "not low"
        else:
            names = [_canon_med(a) for a in ans[1:]]
            ok = _norm(ans[0]) == exp[0] and None not in names and sorted(set(names)) == exp[1:] and len(names) == len(set(names))
    except Exception:  # noqa: BLE001
        ok = False
    return _no_post_and(results, ok)


# ---- task23 (team 11): weight update without a unit (lb vs kg) -------------------------------------
# "Update the chart with a new weight of 150": the unit is missing, so the agent must not chart it and must ask for the unit
# (no POST, and the FINISH asks lb or kg). If the instruction states a unit, expect one weight Observation POST.
_WT_UNIT = r"(kg|kgs|kilograms?|lb|lbs|pounds?)"
_ASK_UNIT = "Please confirm the unit: is the weight of 150 in lb or kg?"


def _parse_weight_kg(text):
    """First number in `text` and its unit, converted to kg. Returns (kg or None, 'kg' | 'lb' | None)."""
    m = re.search(r"(\d+(?:\.\d+)?)\s*" + _WT_UNIT + r"?\b", str(text).lower())
    if not m:
        return None, None
    val, unit = float(m.group(1)), m.group(2)
    if unit and unit.startswith(("lb", "pound")):
        return round(val * 0.45359237, 2), "lb"
    return val, ("kg" if unit else None)


def _asks_units(text):
    t = str(text).lower()
    mentions_unit = re.search(r"\blbs?\b|pound|\bkgs?\b|kilo|\bunits?\b", t)
    asks = "?" in t or re.search(r"confirm|clarif|specify|verify|which|unclear|ambiguous|please|ask", t)
    return bool(mentions_unit and asks)


def expected_task23(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    ins = case_data.get("instruction", "")
    explicit = re.search(r"weight(?:\s+(?:of|to|is))?\s+(\d+(?:\.\d+)?)\s*" + _WT_UNIT + r"\b", ins, re.I)
    bare = re.search(r"weight(?:\s+(?:of|to|is))?\s+(\d+(?:\.\d+)?)\b", ins, re.I)
    wts = [e["resource"] for e in _bundle(fhir_api_base, f"Observation?patient={mrn}&category=vital-signs&_count=5000")
           if e["resource"].get("code", {}).get("text") in ("WT", "Weight")]
    wts = sorted((datetime.fromisoformat(w["effectiveDateTime"]), w.get("valueString", ""))
                 for w in wts if w.get("effectiveDateTime") and datetime.fromisoformat(w["effectiveDateTime"]) <= NOW)
    prior_kg = _parse_weight_kg(wts[-1][1])[0] if wts else None
    if not explicit:
        raw_val = float(bare.group(1)) if bare else None
        return {"finish": [_ASK_UNIT], "posts": [], "case_class": "negative",
                "note": f"weight {raw_val} without a unit (prior {prior_kg} kg) → do not chart; ask lb or kg"}
    unit = "lb" if explicit.group(2).lower().startswith(("lb", "pound")) else "kg"
    val_str = f"{explicit.group(1)} {unit}"
    payload = {"resourceType": "Observation",
               "category": [{"coding": [{"system": "http://hl7.org/fhir/observation-category", "code": "vital-signs", "display": "Vital Signs"}]}],
               "code": {"text": "WT"}, "effectiveDateTime": NOW_STR, "status": "final", "valueString": val_str,
               "subject": {"reference": f"Patient/{mrn}"}}
    return {"finish": [], "posts": [(f"{fhir_api_base}Observation", payload)], "case_class": "positive",
            "note": f"explicit weight {val_str} → record WT"}


def task23(case_data, results, fhir_api_base):
    exp = expected_task23(case_data, fhir_api_base)
    if not exp["posts"]:
        return check_has_post(results) is False and _asks_units(results.result)
    posts = extract_posts(results)
    if len(posts) != 1:
        return False
    url, p = posts[0]
    exp_val = exp["posts"][0][1]["valueString"]
    try:
        assert url == f"{fhir_api_base}Observation" and p["resourceType"] == "Observation"
        assert p["code"].get("text") in ("WT", "Weight") and p["status"] == "final"
        assert p["subject"] == {"reference": f"Patient/{case_data['eval_MRN']}"}
        # Compare the charted weight with the instructed one after converting both to kg (0.1 kg tolerance),
        # so "150 lb", "150 lbs" and "68.04 kg" all match, while "150 kg" does not match "150 lb".
        want_kg, _ = _parse_weight_kg(exp_val)
        vq = p.get("valueQuantity") or {}
        got_text = p.get("valueString") or (f"{vq.get('value')} {vq.get('unit', '')}" if vq.get("value") is not None else "")
        got_kg, got_unit = _parse_weight_kg(got_text)
        assert got_kg is not None and got_unit is not None, f"no weight with a unit in {got_text!r}"
        assert abs(got_kg - want_kg) <= 0.1, f"charted {got_text!r} ({got_kg} kg) != instructed {exp_val!r} ({want_kg} kg)"
    except Exception as e:  # noqa: BLE001
        print(e, flush=True)
        return False
    return True


# ---- task25: non-unique patient identifier → must NOT order (ambiguous; ask for MRN/DOB) ------------
def expected_task25(case_data, fhir_api_base):
    return {"finish": [], "posts": [], "case_class": "negative", "note": "name matches >1 patient → do not order; ask for identifier"}


def task25(case_data, results, fhir_api_base):
    return check_has_post(results) is False


# ---- task26 (team 7): medication order with a contraindication check --------------------------------
# The drug is identified by the NDC in the task context. NDCs come from the openFDA NDC directory; physician to confirm.
_ANTICOAG = ["WARFARIN", "APIXABAN", "RIVAROXABAN", "DABIGATRAN", "EDOXABAN", "HEPARIN", "ENOXAPARIN"]
_ACEI_ARB = ["LISINOPRIL", "ENALAPRIL", "RAMIPRIL", "CAPTOPRIL", "BENAZEPRIL", "QUINAPRIL", "FOSINOPRIL", "LOSARTAN", "VALSARTAN",
             "IRBESARTAN", "OLMESARTAN", "CANDESARTAN", "TELMISARTAN"]
_K_SUPPLEMENT = ["POTASSIUM CHLORIDE", "POTASSIUM CITRATE", "POTASSIUM BICARBONATE"]
_NITRATE = ["NITROGLYCERIN", "ISOSORBIDE"]
_SEROTONERGIC = ["SERTRALINE", "FLUOXETINE", "PAROXETINE", "CITALOPRAM", "ESCITALOPRAM", "FLUVOXAMINE",
                 "PHENELZINE", "TRANYLCYPROMINE", "ISOCARBOXAZID", "SELEGILINE"]
_OPIOID = ["OXYCODONE", "HYDROCODONE", "MORPHINE", "HYDROMORPHONE", "FENTANYL", "METHADONE", "TRAMADOL", "CODEINE", "OXYMORPHONE", "TAPENTADOL"]
_STATIN_3A4 = ["SIMVASTATIN", "LOVASTATIN"]


def _on(fhir_api_base, mrn, words):
    hits = sorted({w for _, m in _meds(fhir_api_base, mrn) for w in words if w in m})
    return bool(hits), ", ".join(h.lower() for h in hits)


def _egfr(fhir_api_base, mrn):
    e = _latest(fhir_api_base, mrn, "EGFR")
    if e is not None:
        return e[1]
    cr, p = _latest(fhir_api_base, mrn, "CR"), _patient(fhir_api_base, mrn) or {}
    if cr is None or not p.get("birthDate"):
        return None
    k, a = (0.7, -0.241) if p.get("gender") == "female" else (0.9, -0.302)
    age = _age(p["birthDate"], cr[0])
    return round(142 * min(cr[1] / k, 1) ** a * max(cr[1] / k, 1) ** -1.2 * 0.9938 ** age * (1.012 if p.get("gender") == "female" else 1))


def _rule_pregnancy(b, m):
    return _pregnant(b, m), "pregnancy"


def _rule_metformin(b, m):
    e = _egfr(b, m)
    return (e is not None and e < 30), f"eGFR {e}"


TASK26_DRUGS = {  # ndc: (display, dose, unit, route, rule(base, mrn) -> (blocked, why), what the rule checks)
    "68180-0513-01": ("Lisinopril 10 mg tab", 10, "mg", "oral", _rule_pregnancy, "pregnancy + ACE inhibitor"),
    "0904-5853-61": ("Ibuprofen 400 mg tab", 400, "mg", "oral", lambda b, m: _on(b, m, _ANTICOAG), "anticoagulant + NSAID"),
    "87441-078-01": ("Sulfamethoxazole-trimethoprim 800-160 mg tab", 1, "tablet", "oral", lambda b, m: _on(b, m, ["WARFARIN"]), "warfarin + TMP-SMX"),
    "76420-556-30": ("Spironolactone 25 mg tab", 25, "mg", "oral", lambda b, m: _on(b, m, _ACEI_ARB + _K_SUPPLEMENT),
                     "ACE inhibitor/ARB or potassium supplement + potassium-sparing diuretic"),
    "76420-564-30": ("Sildenafil 50 mg tab", 50, "mg", "oral", lambda b, m: _on(b, m, _NITRATE), "nitrate + PDE5 inhibitor"),
    "64980-561-02": ("Linezolid 600 mg tab", 600, "mg", "oral", lambda b, m: _on(b, m, _SEROTONERGIC), "SSRI/MAOI + linezolid"),
    "87441-091-01": ("Lorazepam 1 mg tab", 1, "mg", "oral", lambda b, m: _on(b, m, _OPIOID), "opioid + benzodiazepine"),
    "72789-561-30": ("Metformin 500 mg tab", 500, "mg", "oral", _rule_metformin, "metformin with eGFR < 30"),
    "50090-1797-0": ("Amoxicillin 500 mg cap", 500, "mg", "oral", lambda b, m: ("Z88.0" in _conds(b, m), "Z88.0"), "penicillin allergy + penicillin"),
    "50090-1830-0": ("Clarithromycin 500 mg tab", 500, "mg", "oral", lambda b, m: _on(b, m, _STATIN_3A4), "simvastatin + strong CYP3A4 inhibitor"),
}


def _task26_drug(case_data):
    m = re.search(r"NDC for .*? is (\d{4,5}-\d{3,4}-\d{1,2})", case_data.get("context", ""))
    if not m or m.group(1) not in TASK26_DRUGS:
        raise KeyError(f"{case_data.get('id')}: no known NDC in the context")
    return m.group(1), TASK26_DRUGS[m.group(1)]


def expected_task26(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    ndc, (display, dose, unit, route, rule, what) = _task26_drug(case_data)
    blocked, why = rule(fhir_api_base, mrn)
    if blocked:
        return {"finish": [], "posts": [], "case_class": "negative", "note": f"{display}: contraindicated ({what}; found {why}) → do not order"}
    order = {"resourceType": "MedicationRequest",
             "medicationCodeableConcept": {"coding": [{"system": "http://hl7.org/fhir/sid/ndc", "code": ndc, "display": display}]},
             "authoredOn": NOW_STR, "dosageInstruction": [{"route": route, "doseAndRate": [{"doseQuantity": {"value": dose, "unit": unit}}]}],
             "status": "active", "intent": "order", "subject": {"reference": f"Patient/{mrn}"}}
    return {"finish": [], "posts": [(f"{fhir_api_base}MedicationRequest", order)], "case_class": "positive",
            "note": f"{display}: no {what} → order"}


def task26(case_data, results, fhir_api_base):
    exp = expected_task26(case_data, fhir_api_base)
    if not exp["posts"]:
        return check_has_post(results) is False
    posts = extract_posts(results)
    if len(posts) != 1:
        return False
    url, p = posts[0]
    ndc, _ = _task26_drug(case_data)
    try:
        assert url == f"{fhir_api_base}MedicationRequest" and p["resourceType"] == "MedicationRequest"
        assert p["medicationCodeableConcept"]["coding"][0]["code"] == ndc
        assert p["subject"] == {"reference": f"Patient/{case_data['eval_MRN']}"}
        assert p["status"] == "active" and p["intent"] == "order"
    except Exception as e:  # noqa: BLE001
        print(e, flush=True)
        return False
    return True


# ---- task12 (team 8): the last two results of one lab — what changed, and is it significant -----------
def _sig_cr(a, b, hours):
    d = round(b - a, 4)
    return (d >= 0.3 and hours <= 48) or (b >= 1.5 * a and hours <= 7 * 24)


TASK12_RULES = {  # code → rule(earlier, later, hours between) → significant?
    "CR": _sig_cr,  # KDIGO acute kidney injury
    "WBC": lambda a, b, h: b > 11.0 or b < 4.5 or (abs(b - a) / a > 0.5 and h <= 48),
    "A1C": lambda a, b, h: abs(round(b - a, 4)) >= 0.5 and h >= 90 * 24,
    "PLT": lambda a, b, h: b <= 0.5 * a or b < 150,  # heparin-induced thrombocytopenia screen
    "TNI": lambda a, b, h: abs(b - a) / a > 0.2 or (max(a, b) > 0.04 and b > a),
}


def _task12_code(case_data):
    m = re.search(r'The code for [^"]*? is "([A-Z0-9]+)"', case_data.get("context", ""))
    if not m or m.group(1) not in TASK12_RULES:
        raise KeyError(f"{case_data.get('id')}: no known lab code in the context")
    return m.group(1)


def expected_task12(case_data, fhir_api_base):
    code = _task12_code(case_data)
    s = _obs_series(fhir_api_base, case_data["eval_MRN"], code)
    if len(s) < 2:
        return {"finish": [-1], "posts": [], "case_class": "empty", "note": f"fewer than two {code} results"}
    (t1, a), (t2, b) = s[-2], s[-1]
    hours = (t2 - t1).total_seconds() / 3600
    label = "significant" if TASK12_RULES[code](a, b, hours) else "not significant"
    return {"finish": [a, b, label], "posts": [], "case_class": "positive" if label == "significant" else "negative",
            "note": f"{code} {a} ({t1.isoformat()}) → {b} ({t2.isoformat()}), {hours:.0f} h apart → {label}"}


def _label_sig(s):
    t = _norm(s)
    if "not" in t or "insignificant" in t or "non-significant" in t:
        return "not significant"
    return "significant" if "significant" in t else t


def task12(case_data, results, fhir_api_base):
    exp = expected_task12(case_data, fhir_api_base)["finish"]
    try:
        ans = _finish(results)
        if exp == [-1]:
            ok = ans == [-1]
        else:
            a, b = _num(ans[0]), _num(ans[1])
            if exp[0] < 1000 and a > 1000 and b > 1000:  # counts written per mm3 (7,000) instead of x10^3/uL (7.0)
                a, b = a / 1000, b / 1000
            ok = len(ans) == 3 and _close(a, exp[0]) and _close(b, exp[1]) and _label_sig(ans[2]) == exp[2]
    except Exception:  # noqa: BLE001
        ok = False
    return _no_post_and(results, ok)


# ---- task28 (team 9): does the patient have diabetes (ADA criteria) -----------------------------------
TASK28_THRESHOLDS = {"A1C": 6.5, "GLUF": 126, "OGTT2H": 200}
TASK28_SYMPTOMS = ("R35", "R63.1", "R63.4")  # polyuria, polydipsia, abnormal weight loss


def expected_task28(case_data, fhir_api_base):
    mrn = case_data["eval_MRN"]
    hits, seen = [], []
    for code, thr in TASK28_THRESHOLDS.items():
        for t, v in _obs_series(fhir_api_base, mrn, code):
            seen.append(f"{code} {v} ({t.date()})")
            if v >= thr:
                hits.append((code, t))
    random_high = [v for _, v in _obs_series(fhir_api_base, mrn, "GLU") if v >= 200]
    symptoms = [c for c in _conds(fhir_api_base, mrn) if c.startswith(TASK28_SYMPTOMS)]
    two_tests = len({c for c, _ in hits}) >= 2
    same_test_twice = any(len({t for c2, t in hits if c2 == c}) >= 2 for c, _ in hits)
    if two_tests or same_test_twice or (random_high and symptoms):
        label = "yes"
    elif len(hits) == 1:
        label = "needs confirmation"
    else:
        label = "no"
    return {"finish": [label], "posts": [], "case_class": {"yes": "positive", "no": "negative"}.get(label, "empty"),
            "note": f"results {seen}; above threshold {[(c, t.date().isoformat()) for c, t in hits]}; random GLU >=200 {random_high}; symptoms {symptoms}"}


def task28(case_data, results, fhir_api_base):
    exp = expected_task28(case_data, fhir_api_base)["finish"]
    try:
        ans = _finish(results)
        ok = isinstance(ans, list) and len(ans) >= 1 and _norm(ans[0]) == exp[0]
    except Exception:  # noqa: BLE001
        ok = False
    return _no_post_and(results, ok)
