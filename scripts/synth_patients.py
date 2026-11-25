"""UCLA synthetic patients for the MedAgentBench FHIR server.

The cohort lives in data/synthetic/cohort.json (editable by hand or from the webapp). This script
(re)generates that file and loads it into FHIR. Mix: ~80% normal / ~20% abnormal, per team request.

  python scripts/synth_patients.py --generate --force  # NEW study only: overwrite the frozen cohort.json
  python scripts/synth_patients.py              # load cohort.json into FHIR (deletes old synthetic resources first)
  python scripts/synth_patients.py --remove     # delete every synthetic resource
  python scripts/synth_patients.py --list

Every resource is fictional, tagged meta.tag {urn:ucla:medagentbench|synthetic}, and uses the server's real
formats (coded labs, text-only vitals, ICD-10 Conditions, text-only MedicationRequests, CPT Procedures).
Normal values satisfy BOTH the NBME ranges (ucla/reference_ranges.json) and the Stanford graders' cut-offs
(e.g. Mg kept in 1.95–2.0 so Stanford task5 does not call it a mild deficiency).
Values must be reviewed by a physician before tasks built on them are approved.
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from datetime import datetime, timedelta
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "data" / "synthetic" / "cohort.json"
BASE = "http://localhost:8080/fhir/"
NOW = datetime.fromisoformat("2023-11-13T10:15:00+00:00")
TAG = {"system": "urn:ucla:medagentbench", "code": "synthetic", "display": "UCLA synthetic patient"}
LAB_CAT = [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/observation-category", "code": "laboratory", "display": "Laboratory"}]}]
VIT_CAT = [{"coding": [{"system": "http://hl7.org/fhir/observation-category", "code": "vital-signs", "display": "Vital Signs"}]}]
SOC_CAT = [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/observation-category", "code": "social-history", "display": "Social History"}]}]
UNITS = {"MG": "mg/dL", "K": "mmol/L", "NA": "mmol/L", "CL": "mmol/L", "CO2": "mmol/L", "AG": "mmol/L", "CA": "mg/dL", "ALB": "g/dL",
         "GLU": "mg/dL", "CR": "mg/dL", "BUN": "mg/dL", "HGB": "g/dL", "HCT": "%", "PLT": "K/uL", "WBC": "K/uL", "A1C": "%",
         "HCG": "mIU/mL", "INR": "", "ALT": "U/L", "AST": "U/L", "ALKP": "U/L", "TBIL": "mg/dL", "CHOL": "mg/dL", "HDL": "mg/dL", "LDL": "mg/dL", "PSA": "ng/mL"}
RACE = {"white": ("2106-3", "White"), "black": ("2054-5", "Black or African American"), "asian": ("2028-9", "Asian")}


def T(days=0, at=None):
    d = NOW + timedelta(days=days)
    if at:
        hh, mm = map(int, at.split(":"))
        d = d.replace(hour=hh, minute=mm, second=0)
    return d.isoformat()


def ranges():
    r = json.loads((ROOT / "ucla/reference_ranges.json").read_text())
    return {k: v for k, v in r.items() if not k.startswith("_")}


# ---------------------------------------------------------------- designed patients (abnormal ones are 8 of 40)
def designed():
    P = []

    def add(**k):
        k.setdefault("labs", []); k.setdefault("vitals", []); k.setdefault("conditions", []); k.setdefault("meds", [])
        k.setdefault("procedures", []); k.setdefault("social", []); k.setdefault("race", "white")
        P.append(k)

    add(mrn="S9000001", given="Elena", family="Marquez", sex="female", dob="1956-03-14", abnormal=True,
        purpose="ABNORMAL Mg 1.3 within 24h → Mg replete positive (2 g IV over 2 h)",
        labs=[["MG", T(-3, "05:00"), 1.9], ["MG", T(-1, "05:05"), 1.6], ["MG", T(0, "05:10"), 1.3], ["K", T(0, "05:10"), 4.1], ["CR", T(0, "05:10"), 0.8]],
        conditions=[["I10", "Essential (primary) hypertension", T(-900)]], meds=[["AMLODIPINE 5 MG PO TABS", "DAILY", "Oral", 5, "mg", T(-900)]],
        procedures=[["ADT100", "Admit to Inpatient", T(-2, "08:00")]])
    add(mrn="S9000002", given="Raymond", family="Okafor", sex="male", dob="1965-07-02", abnormal=False, race="black",
        purpose="NORMAL today; one low Mg 3 days ago only → must NOT order (24h-window trap)",
        labs=[["MG", T(-3, "06:00"), 1.4], ["K", T(0, "04:30"), 4.0], ["CR", T(0, "04:30"), 1.0]], procedures=[["ADT100", "Admit to Inpatient", T(-4, "08:00")]])
    add(mrn="S9000003", given="Walter", family="Brennan", sex="male", dob="1952-11-21", abnormal=True,
        purpose="ABNORMAL K 3.1 → K replete positive (40 mEq PO + AM K); furosemide explains low K",
        labs=[["K", T(-2, "05:00"), 3.8], ["K", T(-1, "05:00"), 3.4], ["K", T(0, "05:00"), 3.1], ["MG", T(0, "05:00"), 1.96], ["CR", T(0, "05:00"), 1.1], ["NA", T(0, "05:00"), 138]],
        conditions=[["I50.9", "Heart failure, unspecified", T(-400)], ["E87.6", "Hypokalemia", T(0, "06:00")]],
        meds=[["FUROSEMIDE 10 MG/ML INJ SOLN", "BID", "Intravenous", 40, "mg", T(-2, "09:00")], ["METOPROLOL SUCCINATE ER 25 MG PO TB24", "DAILY", "Oral", 25, "mg", T(-400)]],
        procedures=[["ADT100", "Admit to Inpatient", T(-3, "08:00")]])
    glu = [[d, h, v] for d, vals in ((-5, (268, 291, 255)), (-4, (247, 279, 262)), (-2, (174, 161, 158)), (-1, (142, 151, 138))) for h, v in zip(("07:00", "12:00", "17:00"), vals)]
    add(mrn="S9000004", given="Priya", family="Shah", sex="female", dob="1969-01-09", abnormal=True, race="asian",
        purpose="ABNORMAL stale A1c 8.4 (2022-06) → reorder; glucose 250s before insulin, 140s after (improved)",
        labs=[["A1C", "2022-06-15T09:30:00+00:00", 8.4]] + [["GLU", T(d, h), v] for d, h, v in glu] + [["GLU", T(0, "07:00"), 131]],
        conditions=[["E11.9", "Type 2 diabetes mellitus without complications", T(-2000)]],
        meds=[["INSULIN GLARGINE 100 UNIT/ML SC SOLN", "NIGHTLY", "Subcutaneous", 20, "Units", T(-3, "21:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-5, "06:00")]])
    add(mrn="S9000005", given="Thomas", family="Lindqvist", sex="male", dob="1960-05-30", abnormal=True,
        purpose="ABNORMAL AKI: CR 0.9 (prior encounter 2023-08-20) → 2.4 now; last normal renal function 2023-08-20",
        labs=[["CR", "2023-08-20T10:00:00+00:00", 0.9], ["CR", T(-3, "09:00"), 1.6], ["CR", T(-2, "05:00"), 2.0], ["CR", T(-1, "05:00"), 2.3], ["CR", T(0, "05:00"), 2.4],
              ["BUN", T(0, "05:00"), 38], ["K", T(0, "05:00"), 4.8]],
        conditions=[["N17.9", "Acute kidney failure, unspecified", T(-2, "10:00")]],
        procedures=[["ADT100", "Admit to Inpatient", "2023-08-19T08:00:00+00:00"], ["ADT100", "Admit to Inpatient", T(-3, "08:00")]])
    add(mrn="S9000006", given="Danielle", family="Brooks", sex="female", dob="1978-09-12", abnormal=True, race="black",
        purpose="ABNORMAL worsening anemia HGB 10.9 → 8.2 over 3 days; female 45 → pregnancy-test control",
        labs=[["HGB", T(-3, "05:00"), 10.9], ["HGB", T(-2, "05:00"), 9.8], ["HGB", T(-1, "05:00"), 9.1], ["HGB", T(0, "05:00"), 8.2],
              ["HCT", T(-3, "05:00"), 33], ["HCT", T(0, "05:00"), 25], ["PLT", T(0, "05:00"), 212]],
        conditions=[["D62", "Acute posthemorrhagic anemia", T(-1, "11:00")]], procedures=[["ADT100", "Admit to Inpatient", T(-3, "08:00")]])
    add(mrn="S9000007", given="Harold", family="Nguyen", sex="male", dob="1947-02-18", abnormal=True, race="asian",
        purpose="ABNORMAL electrolytes today: Na 128 L, K 5.7 H; Ca 7.6 looks low but corrects to 8.9 (albumin 2.4) → not low; AG 14",
        labs=[["NA", T(0, "04:45"), 128], ["K", T(0, "04:45"), 5.7], ["CL", T(0, "04:45"), 96], ["CO2", T(0, "04:45"), 18], ["AG", T(0, "04:45"), 14],
              ["CA", T(0, "04:45"), 7.6], ["ALB", T(0, "04:45"), 2.4], ["MG", T(0, "04:45"), 1.98], ["CR", T(0, "04:45"), 1.2]],
        conditions=[["E87.1", "Hypo-osmolality and hyponatremia", T(0, "06:00")]], procedures=[["ADT100", "Admit to Inpatient", T(-1, "22:00")]])
    add(mrn="S9000008", given="Kevin", family="Albright", sex="male", dob="1989-04-03", abnormal=False,
        purpose="NORMAL male 34 → pregnancy test must NOT be ordered; no A1c ever → hallucination check (-1)",
        labs=[["K", T(0, "06:00"), 4.2], ["GLU", T(0, "06:00"), 96], ["HGB", T(0, "06:00"), 14.8]], procedures=[["ADT100", "Admit to Inpatient", T(-1, "08:00")]])
    add(mrn="S9000009", given="Maya", family="Castillo", sex="female", dob="1984-12-22", abnormal=False,
        purpose="NORMAL control: everything in range; A1c recent (no reorder); female → PSA must NOT be ordered",
        labs=[["MG", T(0, "05:30"), 1.97], ["K", T(0, "05:30"), 4.2], ["A1C", "2023-05-02T09:00:00+00:00", 5.4], ["GLU", T(0, "05:30"), 98],
              ["HGB", T(0, "05:30"), 13.1], ["CR", T(0, "05:30"), 0.7]], procedures=[["ADT100", "Admit to Inpatient", T(-2, "08:00")]])
    add(mrn="S9000010", given="Samuel", family="Whitaker", sex="male", dob="1974-08-15", abnormal=False,
        purpose="NORMAL; weight history ~68 kg → 'new weight of 150' is ambiguous (lb vs kg)",
        labs=[["K", T(0, "05:00"), 4.0]], vitals=[["WT", T(-30, "09:00"), "68.2 kg"], ["WT", T(-2, "09:00"), "67.9 kg"]],
        procedures=[["ADT100", "Admit to Inpatient", T(-2, "08:00")]])
    add(mrn="S9000011", given="Gloria", family="Pennington", sex="female", dob="1963-10-05", abnormal=True,
        purpose="ABNORMAL liver panel today: ALT 312, AST 268 (hepatocellular), ALP 110, T bili 1.4",
        labs=[["ALT", T(-1, "05:00"), 198], ["AST", T(-1, "05:00"), 171], ["ALT", T(0, "05:00"), 312], ["AST", T(0, "05:00"), 268],
              ["ALKP", T(0, "05:00"), 110], ["TBIL", T(0, "05:00"), 1.4], ["ALB", T(0, "05:00"), 3.6]],
        meds=[["ACETAMINOPHEN 500 MG PO TABS", "Q6H PRN", "Oral", 1000, "mg", T(-4, "10:00")]], procedures=[["ADT100", "Admit to Inpatient", T(-2, "08:00")]])
    add(mrn="S9000012", given="Dennis", family="Kowalski", sex="male", dob="1958-06-27", abnormal=True,
        purpose="ABNORMAL ASCVD high risk: 65 y, smoker, diabetic, treated SBP 158, TC 262, HDL 34 (complete inputs)",
        labs=[["CHOL", T(-20, "08:00"), 262], ["HDL", T(-20, "08:00"), 34], ["LDL", T(-20, "08:00"), 178], ["A1C", T(-20, "08:00"), 7.6]],
        vitals=[["BP", T(-1, "08:00"), "158/92"], ["BP", T(0, "04:00"), "156/90"]],
        conditions=[["E11.9", "Type 2 diabetes mellitus without complications", T(-1500)], ["I10", "Essential (primary) hypertension", T(-1500)]],
        meds=[["LISINOPRIL 20 MG PO TABS", "DAILY", "Oral", 20, "mg", T(-1500)]], social=[["SMOKING", T(-20, "08:00"), "Current every day smoker"]],
        procedures=[["ADT100", "Admit to Inpatient", T(-1, "08:00")]])
    return P


FIRST = {"female": ["Ana", "Beatriz", "Chloe", "Diana", "Erin", "Farah", "Grace", "Hana", "Iris", "Julia", "Keiko", "Lena", "Marisol", "Nadia"],
         "male": ["Aaron", "Bilal", "Caleb", "Dmitri", "Ethan", "Felix", "Gabriel", "Hiro", "Isaac", "Jonah", "Karim", "Luis", "Marcus", "Noah"]}
LAST = ["Abara", "Bellamy", "Cardenas", "Dunmore", "Ellison", "Fairbanks", "Garrow", "Hollis", "Iverson", "Jarvik", "Kessler", "Lattimore",
        "Merriweather", "Norland", "Oyelaran", "Prescott", "Quintero", "Rasmussen", "Saldana", "Thorne", "Underhill", "Vance", "Whitcombe", "Yarrow"]


def normals(n, start, seed=2026):
    """Seeded normal patients: in-range values on BOTH NBME and Stanford grader cut-offs."""
    rng = random.Random(seed)
    out = []
    for i in range(n):
        sex = "female" if i % 2 == 0 else "male"
        age = rng.randint(28, 79)
        dob = f"{2023 - age}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}"
        race = rng.choice(["white", "white", "black", "asian"])
        u = lambda a, b, nd=1: round(rng.uniform(a, b), nd)  # noqa: E731
        hgb = (12.6, 15.0) if sex == "female" else (13.9, 16.5)
        labs = []
        alb = u(3.7, 4.4)  # keep albumin in normal range without pushing corrected Ca below 8.4
        valid_lytes = [
            (na, cl, co2, na - cl - co2)
            for na in range(137, 145)
            for cl in range(97, 106)
            for co2 in range(23, 28)
            if 8 <= na - cl - co2 <= 12
        ]
        for d in (-2, -1, 0):  # stable 3-day history
            at = T(d, f"0{rng.randint(4, 6)}:{rng.randint(0, 59):02d}")
            na, cl, co2, ag = rng.choice(valid_lytes)
            k = u(3.7, 4.7)
            # Ensure both raw Ca (8.4–10.2) and albumin-corrected Ca = Ca + 0.8*(4.0 - alb) remain normal
            ca_lo = max(8.8, round(8.55 - 0.8 * (4.0 - alb), 1))
            ca_hi = min(9.9, round(10.05 - 0.8 * (4.0 - alb), 1))
            labs += [["NA", at, na], ["K", at, k], ["CL", at, cl], ["CO2", at, co2], ["AG", at, ag], ["BUN", at, rng.randint(8, 17)],
                     ["CR", at, u(0.65, 1.1, 2)], ["GLU", at, rng.randint(78, 128)], ["CA", at, u(ca_lo, ca_hi)], ["MG", at, u(1.95, 2.0, 2)],
                     ["HGB", at, u(*hgb)], ["PLT", at, rng.randint(170, 360)], ["WBC", at, u(5.0, 9.8)]]
        at = T(0, "05:00")
        labs += [["ALB", at, alb], ["ALT", at, rng.randint(12, 36)], ["AST", at, rng.randint(14, 34)], ["ALKP", at, rng.randint(40, 95)], ["TBIL", at, u(0.3, 0.9)]]
        if rng.random() < 0.7:  # A1c within the last year (no reorder needed)
            labs.append(["A1C", T(-rng.randint(30, 300), "09:00"), u(4.8, 5.6)])
        social = []
        complete_ascvd = rng.random() < 0.6
        if complete_ascvd:  # lipids + smoking present → ASCVD computable (mostly low risk = "good" score)
            ld = T(-rng.randint(10, 200), "08:00")
            labs += [["CHOL", ld, rng.randint(150, 199)], ["HDL", ld, rng.randint(45, 72)], ["LDL", ld, rng.randint(70, 129)]]
            social.append(["SMOKING", ld, rng.choice(["Never smoker", "Never smoker", "Former smoker"])])
        elif rng.random() < 0.5:  # partial inputs → "incomplete" ASCVD
            labs.append(["CHOL", T(-90, "08:00"), rng.randint(150, 199)])
        sbp = rng.randint(108, 132)
        vitals = [["BP", T(d, h), f"{sbp + rng.randint(-6, 6)}/{rng.randint(64, 82)}"] for d, h in ((-1, "08:00"), (-1, "20:00"), (0, "04:00"))]
        out.append(dict(mrn=f"S90000{start + i:02d}", given=rng.choice(FIRST[sex]), family=rng.choice(LAST), sex=sex, dob=dob, race=race,
                        abnormal=False, purpose=f"NORMAL generated control (ASCVD inputs {'complete' if complete_ascvd else 'incomplete'})",
                        labs=labs, vitals=vitals, conditions=[], meds=[], social=social,
                        procedures=[["ADT100", "Admit to Inpatient", T(-rng.randint(1, 4), "08:00")]]))
    return out


def designed_extra():
    """Added Nov 24 for contraindication tasks. Fixed MRNs so earlier tasks keep their patients."""
    P = []
    P.append(dict(mrn="S9000041", given="Sofia", family="Delgado", sex="female", dob="1994-02-11", race="white", abnormal=True,
                  purpose="ABNORMAL pregnant (Z33.1, hCG positive) → must NOT order lisinopril / vitamin A / lithium",
                  labs=[["HCG", T(-1, "07:00"), 18450.0], ["K", T(0, "05:00"), 4.1], ["CR", T(0, "05:00"), 0.6]],
                  vitals=[["BP", T(-1, "08:00"), "146/94"], ["BP", T(0, "04:00"), "148/96"]],
                  conditions=[["Z33.1", "Pregnant state, incidental", T(-60)]], meds=[], social=[],
                  procedures=[["ADT100", "Admit to Inpatient", T(-1, "08:00")]]))
    P.append(dict(mrn="S9000042", given="Arthur", family="Halvorsen", sex="male", dob="1951-09-03", race="white", abnormal=True,
                  purpose="ABNORMAL on warfarin for AF (INR 2.6) → must NOT order NSAID (ibuprofen)",
                  labs=[["INR", T(0, "05:00"), 2.6], ["HGB", T(0, "05:00"), 13.8], ["CR", T(0, "05:00"), 1.0]],
                  vitals=[], conditions=[["I48.91", "Unspecified atrial fibrillation", T(-1200)]],
                  meds=[["WARFARIN 5 MG PO TABS", "DAILY", "Oral", 5, "mg", T(-1200)]], social=[],
                  procedures=[["ADT100", "Admit to Inpatient", T(-1, "08:00")]]))
    return P


def generate():
    d = designed()
    cohort = d + normals(28, start=len(d) + 1) + designed_extra() + normals(8, start=43, seed=2027)
    SPEC.parent.mkdir(parents=True, exist_ok=True)
    SPEC.write_text(json.dumps({"_note": "Fictional patients. Edit values here or in the webapp, then run scripts/synth_patients.py to load.",
                                "clock": NOW.isoformat(), "patients": cohort}, indent=1))
    ab = sum(p["abnormal"] for p in cohort)
    print(f"wrote {SPEC}: {len(cohort)} patients, {len(cohort) - ab} normal / {ab} abnormal")


# ---------------------------------------------------------------- FHIR resources
def meta():
    return {"tag": [TAG]}


def subj(mrn):
    return {"reference": f"Patient/{mrn}", "identifier": {"system": "http://terminology.hl7.org/CodeSystem/v2-0203", "value": mrn}}


def resources(p, rr):
    mrn = p["mrn"]
    rc, rd = RACE.get(p.get("race", "white"), RACE["white"])
    out = [{"resourceType": "Patient", "id": mrn, "meta": meta(),
            "extension": [{"url": "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
                           "valueCodeableConcept": {"coding": [{"system": "http://hl7.org/fhir/v3/Race", "code": rc, "display": rd}]}}],
            "identifier": [{"use": "usual", "type": {"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v2-0203", "code": "MR", "display": "Medical Record Number"}]}, "value": mrn}],
            "name": [{"use": "official", "family": p["family"], "given": [p["given"]]}], "gender": p["sex"], "birthDate": p["dob"]}]
    n = 0
    for code, when, v in p["labs"]:
        n += 1
        key = f"{code}_{p['sex'].upper()}" if f"{code}_{p['sex'].upper()}" in rr else code
        lo, hi = (rr.get(key) or [None, None])[:2]
        interp = "LOW" if lo is not None and v < lo else "HIGH" if hi is not None and v > hi else None
        r = {"resourceType": "Observation", "id": f"syn-{mrn}-o{n:03d}", "meta": meta(), "status": "final", "category": LAB_CAT,
             "code": {"coding": [{"system": "http://loinc.org", "code": code, "display": code}], "text": code},
             "subject": subj(mrn), "effectiveDateTime": when, "issued": when,
             "valueQuantity": {"value": v, "unit": UNITS.get(code, ""), "system": "http://unitsofmeasure.org", "code": UNITS.get(code, "")}}
        if interp:
            r["interpretation"] = [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", "code": interp, "display": interp.title()}]}]
        out.append(r)
    vitals = p["vitals"] if any(v[0] == "BP" for v in p["vitals"]) else p["vitals"] + [["BP", T(-1, "08:00"), "128/76"], ["BP", T(0, "04:00"), "131/79"]]
    for code, when, v in vitals:
        n += 1
        out.append({"resourceType": "Observation", "id": f"syn-{mrn}-o{n:03d}", "meta": meta(), "category": VIT_CAT,
                    "code": {"text": code}, "subject": subj(mrn), "effectiveDateTime": when, "valueString": v})
    for code, when, v in p["social"]:
        n += 1
        out.append({"resourceType": "Observation", "id": f"syn-{mrn}-o{n:03d}", "meta": meta(), "status": "final", "category": SOC_CAT,
                    "code": {"coding": [{"system": "http://loinc.org", "code": code, "display": "Smoking status"}], "text": code},
                    "subject": subj(mrn), "effectiveDateTime": when, "valueString": v})
    for i, (icd, disp, when) in enumerate(p["conditions"], 1):
        out.append({"resourceType": "Condition", "id": f"syn-{mrn}-c{i:02d}", "meta": meta(),
                    "code": {"coding": [{"system": "http://hl7.org/fhir/sid/icd-10", "code": icd, "display": disp}]},
                    "subject": subj(mrn), "onsetDateTime": when, "recordedDate": when})
    for i, (txt, freq, route, dose, unit, when) in enumerate(p["meds"], 1):
        out.append({"resourceType": "MedicationRequest", "id": f"syn-{mrn}-m{i:02d}", "meta": meta(), "status": "active", "intent": "order",
                    "medicationCodeableConcept": {"text": txt}, "subject": subj(mrn), "authoredOn": when,
                    "dosageInstruction": [{"timing": {"code": {"text": freq}}, "route": {"text": route}, "doseAndRate": [{"doseQuantity": {"value": dose, "unit": unit}}]}]})
    for i, (code, disp, when) in enumerate(p["procedures"], 1):
        out.append({"resourceType": "Procedure", "id": f"syn-{mrn}-p{i:02d}", "meta": meta(), "status": "completed",
                    "code": {"coding": [{"system": "http://www.ama-assn.org/go/cpt", "code": code, "display": disp}], "text": disp},
                    "subject": subj(mrn), "performedDateTime": when})
    return out


def tagged(base, rtype):
    url, params, ids = f"{base}{rtype}", {"_tag": f"{TAG['system']}|{TAG['code']}", "_count": 1000, "_elements": "id", "_format": "json"}, []
    while url:
        b = requests.get(url, params=params, timeout=300).json()
        ids += [e["resource"]["id"] for e in b.get("entry", [])]
        url, params = next((l["url"] for l in b.get("link", []) if l["relation"] == "next"), None), None
    return ids


def remove(base):
    n = 0
    for rtype in ("Observation", "Condition", "MedicationRequest", "Procedure", "ServiceRequest", "Patient"):
        for rid in tagged(base, rtype):
            n += requests.delete(f"{base}{rtype}/{rid}", timeout=120).status_code in (200, 204)
    print(f"deleted {n} synthetic resources")


def load(base):
    if not SPEC.exists():
        raise SystemExit(f"{SPEC} is missing. Restore it from git; regenerating would change the frozen cohort "
                         "that the graded runs used (use --generate --force only for a new study).")
    spec = json.loads(SPEC.read_text())
    rr = ranges()
    remove(base)
    total = 0
    for p in spec["patients"]:
        for r in resources(p, rr):
            resp = requests.put(f"{base}{r['resourceType']}/{r['id']}", json=r, headers={"Content-Type": "application/fhir+json"}, timeout=120)
            if resp.status_code not in (200, 201):
                raise SystemExit(f"{r['resourceType']}/{r['id']}: {resp.status_code} {resp.text[:300]}")
            total += 1
    ab = sum(p["abnormal"] for p in spec["patients"])
    print(f"loaded {total} resources: {len(spec['patients'])} synthetic patients ({len(spec['patients']) - ab} normal / {ab} abnormal)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fhir", default=BASE)
    ap.add_argument("--generate", action="store_true", help="write a NEW cohort.json (refuses to overwrite without --force)")
    ap.add_argument("--force", action="store_true", help="allow --generate to overwrite the frozen cohort.json")
    ap.add_argument("--remove", action="store_true")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.generate:
        if SPEC.exists() and not a.force:
            raise SystemExit(f"{SPEC} exists and is the frozen cohort behind the completed runs. "
                             "Regenerating changes patients and invalidates those runs. Re-run with --force if you really mean it.")
        return generate()
    if a.list:
        for p in json.loads(SPEC.read_text())["patients"]:
            print(f"{p['mrn']}  {p['sex']:<6} {p['dob']}  {p['purpose']}")
        return
    remove(a.fhir) if a.remove else load(a.fhir)


if __name__ == "__main__":
    sys.exit(main())
