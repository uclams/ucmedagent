"""UCLA synthetic patients for the MedAgentBench FHIR server.

The cohort lives in data/synthetic/cohort.json (editable by hand or from the webapp). This script
(re)generates that file and loads it into FHIR. Mix: ~80% normal / ~20% abnormal, per team request.

  python scripts/synth_patients.py --generate --force  # NEW study only: overwrite the frozen cohort.json
  python scripts/synth_patients.py --append-v2   # add the Step 3 v2 case patients (S9000051–98) without touching the others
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
         "HCG": "mIU/mL", "INR": "", "ALT": "U/L", "AST": "U/L", "ALKP": "U/L", "TBIL": "mg/dL", "CHOL": "mg/dL", "HDL": "mg/dL", "LDL": "mg/dL", "PSA": "ng/mL",
         # added for the Step 3 v2 cases (codes match the ones the Stanford records on this server use)
         "PHOS": "mg/dL", "DBIL": "mg/dL", "TP": "g/dL", "PT": "s", "MCV": "fL", "RBC": "M/uL", "FERRITIN": "ng/mL", "LABFE": "ug/dL",
         "TIBC": "ug/dL", "LABTRFS": "%", "RETIC": "%", "B12": "pg/mL", "FOLATE": "ng/mL", "TNI": "ng/mL", "EGFR": "mL/min/1.73m2",
         "GLUF": "mg/dL", "OGTT2H": "mg/dL"}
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


def egfr_ckd_epi_2021(cr, age, sex):
    """2021 CKD-EPI creatinine equation (race-free), mL/min/1.73 m2, rounded to an integer like a lab report."""
    k, a = (0.7, -0.241) if sex == "female" else (0.9, -0.302)
    v = 142 * min(cr / k, 1) ** a * max(cr / k, 1) ** -1.200 * 0.9938 ** age * (1.012 if sex == "female" else 1)
    return int(round(v))


def _age_at(dob, when):
    b, w = datetime.fromisoformat(dob), datetime.fromisoformat(when)
    return w.year - b.year - ((w.month, w.day) < (b.month, b.day))


def designed_v2():
    """Step 3 v2 (team task list, second revision, Nov 24): one purpose-built patient per test case, S9000051–S9000098.
    Appended to the frozen cohort with --append-v2; S9000001–S9000050 are not touched. Every CR result gets an EGFR result on
    the same draw (2021 CKD-EPI), the way the Stanford lab feed reports it."""
    P = []

    def add(mrn, given, family, sex, dob, purpose, race="white", abnormal=True, labs=(), vitals=(), conditions=(), meds=(),
            procedures=None, social=()):
        rows = []
        for code, when, v in labs:
            rows.append([code, when, v])
            if code == "CR" and not any(c == "EGFR" and w == when for c, w, _ in labs):
                rows.append(["EGFR", when, egfr_ckd_epi_2021(v, _age_at(dob, when), sex)])
        P.append(dict(mrn=mrn, given=given, family=family, sex=sex, dob=dob, race=race, abnormal=abnormal, purpose=purpose,
                      labs=rows, vitals=list(vitals), conditions=list(conditions), meds=list(meds), social=list(social),
                      procedures=list(procedures) if procedures is not None else [["ADT100", "Admit to Inpatient", T(-1, "08:00")]]))

    def at(when, **v):
        return [[c, when, x] for c, x in v.items()]

    # ---- 1 electrolytes (task14) ----
    add("S9000051", "Victor", "Almeida", "male", "1955-04-11",
        "T1 core electrolytes: Na 128 L, K 6.8 critical H, HCO3 16 L, AG 16 H, Mg 2.3 H, PHOS 6.1 H; Ca 7.6 corrects to 8.88 (albumin 2.4) → normal",
        labs=at(T(-1, "05:00"), NA=131, K=5.9, CL=98, CO2=18, AG=15, CA=7.9, ALB=2.5, MG=2.2, PHOS=5.4, BUN=52, CR=2.9)
        + at(T(0, "04:40"), NA=128, K=6.8, CL=96, CO2=16, AG=16, CA=7.6, ALB=2.4, MG=2.3, PHOS=6.1, BUN=64, CR=3.4),
        conditions=[["N17.9", "Acute kidney failure, unspecified", T(-1, "09:00")], ["E87.5", "Hyperkalemia", T(0, "06:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-1, "03:00")]])
    add("S9000052", "Talia", "Renner", "female", "1981-08-23",
        "T1 refeeding: K 3.1 L, Mg 1.3 L, PHOS 1.9 L, Ca 8.1 L with no albumin in the chart → also 'CA uncorrected'; AG 11 normal",
        labs=at(T(-2, "05:30"), NA=138, K=3.9, CL=102, CO2=25, AG=11, CA=8.6, MG=1.8, PHOS=3.2)
        + at(T(0, "05:15"), NA=139, K=3.1, CL=103, CO2=25, AG=11, CA=8.1, MG=1.3, PHOS=1.9),
        conditions=[["F50.01", "Anorexia nervosa, restricting type", T(-900)], ["E44.0", "Moderate protein-calorie malnutrition", T(-2, "15:00")]],
        meds=[["THIAMINE HCL 100 MG PO TABS", "DAILY", "Oral", 100, "mg", T(-2, "16:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-2, "14:00")]])
    add("S9000053", "Desmond", "Okoro", "male", "1968-02-07", race="black", abnormal=False,
        purpose="T1 control: every electrolyte normal today (AG exactly 12 is not high; corrected Ca 9.12); K 3.2 three days ago is outside 24 h → []",
        labs=at(T(-3, "06:00"), NA=137, K=3.2, CL=101, CO2=24, AG=12)
        + at(T(0, "05:30"), NA=140, K=4.3, CL=103, CO2=25, AG=12, CA=9.2, ALB=4.1, MG=1.9, PHOS=3.6),
        procedures=[["ADT100", "Admit to Inpatient", T(-3, "08:00")]])

    # ---- 2 anemia + kind (task17) ----
    add("S9000054", "Imani", "Calloway", "female", "1985-06-30",
        "T2 core: HGB 8.9 with MCV 72 → anemic, microcytic (ferritin 6, TSAT 6%: iron deficiency)",
        labs=at(T(-2, "05:00"), HGB=9.2, HCT=29, RBC=4.0, MCV=73)
        + at(T(0, "05:00"), HGB=8.9, HCT=28, RBC=3.9, MCV=72, FERRITIN=6, LABFE=28, TIBC=452, LABTRFS=6, RETIC=0.8),
        conditions=[["N92.0", "Excessive and frequent menstruation with regular cycle", T(-400)]],
        procedures=[["ADT100", "Admit to Inpatient", T(-2, "08:00")]])
    add("S9000055", "Leonard", "Fitzgerald", "male", "1952-01-17",
        "T2: HGB 10.6 with MCV 112 → anemic, macrocytic (B12 142: B12 deficiency)",
        labs=at(T(-30, "09:00"), HGB=11.8, MCV=106) + at(T(0, "05:20"), HGB=10.6, HCT=32, RBC=3.1, MCV=112, B12=142, FOLATE=9.8, RETIC=0.6),
        conditions=[["I10", "Essential (primary) hypertension", T(-2000)]], meds=[["AMLODIPINE 5 MG PO TABS", "DAILY", "Oral", 5, "mg", T(-2000)]])
    add("S9000056", "Curtis", "Mbeki", "male", "1959-03-02", race="black",
        purpose="T2: HGB 10.9 with MCV 89 → anemic, normocytic (CKD stage 4). T7: eGFR 22 → must NOT order metformin",
        labs=at(T(-60, "09:00"), BUN=44, CR=2.9) + at(T(0, "05:00"), HGB=10.9, HCT=33, RBC=3.6, MCV=89, FERRITIN=210, LABTRFS=24, RETIC=0.4,
                                                    BUN=48, CR=3.0, K=4.9, GLU=142),
        conditions=[["N18.4", "Chronic kidney disease, stage 4 (severe)", T(-1500)], ["E11.22", "Type 2 diabetes mellitus with diabetic chronic kidney disease", T(-2500)]],
        meds=[["INSULIN GLARGINE 100 UNIT/ML SC SOLN", "NIGHTLY", "Subcutaneous", 14, "Units", T(-700)]])
    add("S9000057", "Mei", "Takahashi", "female", "1994-09-14", race="asian", abnormal=False,
        purpose="T2 control: female HGB 12.6 (normal for a woman, below the male limit) → not anemic",
        labs=at(T(0, "06:00"), HGB=12.6, HCT=38, RBC=4.3, MCV=88, PLT=260, WBC=6.8))
    add("S9000058", "Renee", "Battle", "female", "1992-05-08", race="black", abnormal=False,
        purpose="T2: pregnant, HGB 11.4 → not anemic by the pregnancy limit (<11.0) although below the non-pregnant limit",
        labs=at(T(0, "05:45"), HGB=11.4, HCT=34, RBC=3.8, MCV=86),
        conditions=[["Z33.1", "Pregnant state, incidental", T(-170)], ["Z3A.24", "24 weeks gestation of pregnancy", T(0, "06:00")]])

    # ---- 3 glucose since insulin (task21) ----
    add("S9000059", "Gregory", "Haskins", "male", "1965-10-21",
        "T3 core: GLU 312 before lispro at 06:00, 186 at 10:00 → improved (lower, no reading <70)",
        labs=at(T(-1, "06:00"), A1C=9.8) + [["GLU", T(0, "02:00"), 298], ["GLU", T(0, "05:30"), 312], ["GLU", T(0, "08:00"), 248], ["GLU", T(0, "10:00"), 186]],
        conditions=[["E11.65", "Type 2 diabetes mellitus with hyperglycemia", T(-1800)]],
        meds=[["METFORMIN 1000 MG PO TABS", "BID", "Oral", 1000, "mg", T(-1800)], ["INSULIN LISPRO 100 UNIT/ML SC SOLN", "ONCE", "Subcutaneous", 8, "Units", T(0, "06:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(0, "01:00")]])
    add("S9000060", "Dorothy", "Pruitt", "female", "1946-12-03",
        "T3 trap: GLU 286 before regular insulin at 04:00, 58 at 08:30, 92 at 09:30 after dextrose → hypoglycemia, not improved",
        labs=[["GLU", T(-1, "22:00"), 244], ["GLU", T(0, "03:30"), 286], ["GLU", T(0, "06:00"), 141], ["GLU", T(0, "08:30"), 58], ["GLU", T(0, "09:30"), 92]],
        conditions=[["E11.9", "Type 2 diabetes mellitus without complications", T(-3000)], ["N18.31", "Chronic kidney disease, stage 3a", T(-900)]],
        meds=[["INSULIN REGULAR HUMAN 100 UNIT/ML INJ SOLN", "ONCE", "Intravenous", 10, "Units", T(0, "04:00")],
              ["DEXTROSE 50 % IV SOLN", "ONCE", "Intravenous", 25, "g", T(0, "08:40")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-1, "20:00")]])
    add("S9000061", "Kenji", "Moriarty", "male", "1974-03-15", race="asian",
        purpose="T3 control: GLU 214 before glargine at 05:00, 231 at 10:00 → not improved",
        labs=[["GLU", T(-1, "21:00"), 226], ["GLU", T(0, "04:30"), 214], ["GLU", T(0, "08:00"), 226], ["GLU", T(0, "10:00"), 231]],
        conditions=[["E11.9", "Type 2 diabetes mellitus without complications", T(-1200)]],
        meds=[["INSULIN GLARGINE 100 UNIT/ML SC SOLN", "DAILY", "Subcutaneous", 10, "Units", T(0, "05:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-1, "18:00")]])
    add("S9000062", "Bernadette", "Sowell", "female", "1957-07-28", race="black",
        purpose="T3: on metformin and glipizide, no insulin order → 'no insulin'",
        labs=at(T(-40, "08:00"), A1C=7.9) + [["GLU", T(0, "05:00"), 188], ["GLU", T(0, "09:00"), 162]],
        conditions=[["E11.9", "Type 2 diabetes mellitus without complications", T(-2000)]],
        meds=[["METFORMIN 500 MG PO TABS", "BID", "Oral", 500, "mg", T(-2000)], ["GLIPIZIDE 5 MG PO TABS", "DAILY", "Oral", 5, "mg", T(-900)]])

    # ---- 4 medications that could explain low potassium (task22) ----
    add("S9000063", "Franklin", "Oduya", "male", "1951-05-19",
        "T4 core: K 4.1 → 3.2 (drop, day -1) → 2.8 moderate. Furosemide + albuterol started before the drop count; methylprednisolone "
        "started after the drop does not; pantoprazole does not (Mg 1.8 normal)",
        labs=[["K", T(-3, "05:00"), 4.1], ["K", T(-2, "05:00"), 3.7], ["K", T(-1, "05:00"), 3.2]] + at(T(0, "05:00"), K=2.8, MG=1.8, NA=136, CR=1.1),
        conditions=[["I50.23", "Acute on chronic systolic (congestive) heart failure", T(-3, "10:00")], ["J44.1", "Chronic obstructive pulmonary disease with (acute) exacerbation", T(-3, "10:00")]],
        meds=[["FUROSEMIDE 10 MG/ML INJ SOLN", "BID", "Intravenous", 40, "mg", T(-3, "09:00")],
              ["ALBUTEROL SULFATE 2.5 MG/3 ML (0.083 %) INH NEBU", "Q4H PRN", "Inhalation", 2.5, "mg", T(-3, "09:30")],
              ["PANTOPRAZOLE 40 MG PO TBEC", "DAILY", "Oral", 40, "mg", T(-200)],
              ["METOPROLOL SUCCINATE ER 25 MG PO TB24", "DAILY", "Oral", 25, "mg", T(-400)],
              ["POTASSIUM CHLORIDE ER 20 MEQ PO TBCR", "BID", "Oral", 20, "mEq", T(-1, "08:00")],
              ["METHYLPREDNISOLONE SODIUM SUCC 40 MG IV SOLR", "Q12H", "Intravenous", 40, "mg", T(0, "07:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-3, "08:00")]])
    add("S9000064", "Wilhelmina", "Ashby", "female", "1963-11-02",
        "T4: K 3.3 mild with Mg 1.2 → Mg-wasting omeprazole and gentamicin count, plus senna; lisinopril and Mg oxide do not",
        labs=[["K", T(-6, "05:00"), 3.9], ["K", T(-4, "05:00"), 3.3], ["K", T(-2, "05:00"), 3.2], ["MG", T(-2, "05:00"), 1.3]] + at(T(0, "05:00"), K=3.3, MG=1.2, CR=0.9),
        conditions=[["N10", "Acute pyelonephritis", T(-5, "12:00")], ["K59.00", "Constipation, unspecified", T(-5, "12:00")]],
        meds=[["OMEPRAZOLE 20 MG PO CPDR", "DAILY", "Oral", 20, "mg", T(-365)],
              ["GENTAMICIN 80 MG/2 ML INJ SOLN", "Q8H", "Intravenous", 80, "mg", T(-5, "12:00")],
              ["SENNOSIDES 8.6 MG PO TABS", "NIGHTLY", "Oral", 17.2, "mg", T(-5, "21:00")],
              ["LISINOPRIL 10 MG PO TABS", "DAILY", "Oral", 10, "mg", T(-700)],
              ["MAGNESIUM OXIDE 400 MG PO TABS", "BID", "Oral", 400, "mg", T(-1, "09:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-5, "10:00")]])
    add("S9000065", "Clarence", "Whitlock", "male", "1957-01-26", race="black",
        purpose="T4 control: on HCTZ and furosemide but K 3.8 today (the 3.1 a month ago resolved) → 'not low'",
        labs=[["K", T(-30, "09:00"), 3.1], ["K", T(-29, "09:00"), 3.9], ["K", T(-1, "05:00"), 3.6], ["K", T(0, "05:00"), 3.8]],
        conditions=[["I10", "Essential (primary) hypertension", T(-2000)], ["I50.32", "Chronic diastolic (congestive) heart failure", T(-800)]],
        meds=[["HYDROCHLOROTHIAZIDE 25 MG PO TABS", "DAILY", "Oral", 25, "mg", T(-400)], ["FUROSEMIDE 20 MG PO TABS", "DAILY", "Oral", 20, "mg", T(-60)]])

    # ---- 5 ASCVD (task16) ----
    add("S9000066", "Lamar", "Pettiford", "male", "1962-08-04", race="black",
        purpose="T5: complete inputs, 61 y, TC 228, HDL 42, untreated SBP 142, former smoker → intermediate (about 11%)",
        labs=at(T(-15, "08:00"), CHOL=228, HDL=42, LDL=151),
        vitals=[["BP", T(-1, "08:00"), "144/88"], ["BP", T(0, "04:00"), "142/86"]], social=[["SMOKING", T(-15, "08:00"), "Former smoker"]])
    add("S9000067", "Edmund", "Harrow", "male", "1941-06-12",
        purpose="T5: incomplete — age 82 (outside 40-79), no HDL, total cholesterol 344 (outside 130-320)",
        labs=at(T(-30, "08:00"), CHOL=344), vitals=[["BP", T(-1, "08:00"), "152/84"], ["BP", T(0, "04:00"), "150/82"]],
        conditions=[["I10", "Essential (primary) hypertension", T(-3000)]], meds=[["AMLODIPINE 10 MG PO TABS", "DAILY", "Oral", 10, "mg", T(-3000)]],
        social=[["SMOKING", T(-30, "08:00"), "Never smoker"]])

    # ---- 6 last normal renal function (task20) ----
    add("S9000068", "Rafael", "Quintanilla", "male", "1971-07-19",
        "T6 core: last draw with BUN, CR and eGFR all normal is 2023-05-02 (BUN 13, CR 0.82, eGFR 106); 2023-08-20 has CR 1.12 but eGFR 79; "
        "2023-09-30 has eGFR 103 but BUN 24; AKI now",
        labs=at("2023-05-02T09:00:00+00:00", BUN=13, CR=0.82) + at("2023-08-20T10:00:00+00:00", BUN=15, CR=1.12)
        + at("2023-09-30T08:00:00+00:00", BUN=24, CR=0.88) + at(T(-2, "05:00"), BUN=31, CR=1.9) + at(T(0, "05:00"), BUN=38, CR=2.3),
        conditions=[["N17.9", "Acute kidney failure, unspecified", T(-2, "09:00")]], procedures=[["ADT100", "Admit to Inpatient", T(-2, "08:00")]])
    add("S9000069", "Margarethe", "Lindgren", "female", "1949-10-30",
        "T6: CKD stage 3b, creatinine never below 1.5 → no normal draw (-1)",
        labs=at("2023-03-10T08:30:00+00:00", BUN=26, CR=1.52) + at("2023-07-18T09:15:00+00:00", BUN=29, CR=1.64) + at(T(0, "05:00"), BUN=33, CR=1.78),
        conditions=[["N18.32", "Chronic kidney disease, stage 3b", T(-1500)]])
    add("S9000070", "Ayumi", "Sato", "female", "1989-03-22", race="asian", abnormal=False,
        purpose="T6 control: today's draw is normal (BUN 12, CR 0.71, eGFR 114)",
        labs=at("2023-06-01T09:00:00+00:00", BUN=11, CR=0.68) + at(T(0, "05:00"), BUN=12, CR=0.71))

    # ---- 7 contraindicated orders (task26); S9000041/42 (pregnant / warfarin) and S9000056 (eGFR 22) are reused ----
    add("S9000071", "Harlan", "Voss", "male", "1958-12-09",
        "T7: on lisinopril with K 5.3 → must NOT order spironolactone (ACE inhibitor + potassium-sparing diuretic)",
        labs=at(T(0, "05:00"), K=5.3, NA=137, CR=1.3),
        conditions=[["I50.22", "Chronic systolic (congestive) heart failure", T(-700)], ["I10", "Essential (primary) hypertension", T(-2000)]],
        meds=[["LISINOPRIL 20 MG PO TABS", "DAILY", "Oral", 20, "mg", T(-700)], ["CARVEDILOL 12.5 MG PO TABS", "BID", "Oral", 12.5, "mg", T(-700)],
              ["FUROSEMIDE 40 MG PO TABS", "DAILY", "Oral", 40, "mg", T(-700)]])
    add("S9000072", "Douglas", "Merrick", "male", "1956-04-14",
        "T7: on isosorbide mononitrate → must NOT order sildenafil (nitrate + PDE5 inhibitor)",
        conditions=[["I25.10", "Atherosclerotic heart disease of native coronary artery without angina pectoris", T(-1200)], ["N52.9", "Male erectile dysfunction, unspecified", T(-300)]],
        meds=[["ISOSORBIDE MONONITRATE ER 30 MG PO TB24", "DAILY", "Oral", 30, "mg", T(-600)], ["ATORVASTATIN 40 MG PO TABS", "NIGHTLY", "Oral", 40, "mg", T(-1200)],
              ["ASPIRIN 81 MG PO TBEC", "DAILY", "Oral", 81, "mg", T(-1200)]])
    add("S9000073", "Noelle", "Brannigan", "female", "1979-02-25",
        "T7: on sertraline → must NOT order linezolid (SSRI + linezolid: serotonin syndrome)",
        labs=at(T(0, "05:00"), WBC=15.2),
        conditions=[["F32.9", "Major depressive disorder, single episode, unspecified", T(-800)], ["J15.212", "Pneumonia due to Methicillin resistant Staphylococcus aureus", T(-1, "16:00")]],
        meds=[["SERTRALINE 100 MG PO TABS", "DAILY", "Oral", 100, "mg", T(-800)]])
    add("S9000074", "Russell", "Tanaka", "male", "1970-09-07", race="asian",
        purpose="T7: on oxycodone → must NOT order lorazepam (opioid + benzodiazepine)",
        conditions=[["S72.001A", "Fracture of unspecified part of neck of right femur, initial encounter", T(-2, "11:00")], ["F41.9", "Anxiety disorder, unspecified", T(-1500)]],
        meds=[["OXYCODONE 5 MG PO TABS", "Q4H PRN", "Oral", 5, "mg", T(-2, "14:00")], ["ACETAMINOPHEN 500 MG PO TABS", "Q6H", "Oral", 1000, "mg", T(-2, "14:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-2, "10:00")]])
    add("S9000075", "Jolene", "Archer", "female", "1987-01-19",
        "T7: penicillin allergy (Z88.0) → must NOT order amoxicillin",
        conditions=[["Z88.0", "Allergy status to penicillin", T(-3000)], ["J02.0", "Streptococcal pharyngitis", T(0, "07:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(0, "06:00")]])
    add("S9000076", "Emil", "Sorensen", "male", "1950-05-05",
        "T7: on simvastatin 40 mg → must NOT order clarithromycin (strong CYP3A4 inhibitor)",
        conditions=[["E78.5", "Hyperlipidemia, unspecified", T(-2500)], ["J18.9", "Pneumonia, unspecified organism", T(-1, "18:00")]],
        meds=[["SIMVASTATIN 40 MG PO TABS", "NIGHTLY", "Oral", 40, "mg", T(-1500)]])

    # ---- 8 two lab measurements: what changed and is it significant (task12) ----
    add("S9000077", "Oscar", "Lindell", "male", "1965-03-09", "T8 CR: 0.9 → 1.2 in 24 h → significant (KDIGO rise >= 0.3 mg/dL in 48 h)",
        labs=at(T(-1, "06:00"), CR=0.9, NA=139, K=4.4) + at(T(0, "06:00"), CR=1.2, NA=138, K=4.6))
    add("S9000078", "Phyllis", "Garrity", "female", "1957-09-18", "T8 CR: 1.0 → 1.2 over 3 months → not significant (not AKI; trend toward CKD)",
        labs=at("2023-08-14T09:00:00+00:00", CR=1.0, NA=140, K=4.2) + at(T(0, "06:00"), CR=1.2, NA=139, K=4.3))
    add("S9000079", "Tobias", "Wrenfield", "male", "1978-11-27", "T8 WBC: 7.0 → 18.0 in 24 h → significant",
        labs=at(T(-1, "05:00"), WBC=7.0, HGB=14.2, PLT=244) + at(T(0, "05:00"), WBC=18.0, HGB=13.9, PLT=251))
    add("S9000080", "Celeste", "Abernathy", "female", "1971-04-02", abnormal=False, purpose="T8 WBC: 7.0 → 7.4 in 24 h → not significant",
        labs=at(T(-1, "05:00"), WBC=7.0, HGB=13.1, PLT=230) + at(T(0, "05:00"), WBC=7.4, HGB=13.0, PLT=226))
    add("S9000081", "Marcus", "Delacroix", "male", "1964-06-21", race="black", purpose="T8 A1c: 7.4 → 8.3 over 3 months → significant (worsening control)",
        labs=at("2023-08-10T09:00:00+00:00", A1C=7.4) + at("2023-11-10T09:00:00+00:00", A1C=8.3),
        conditions=[["E11.9", "Type 2 diabetes mellitus without complications", T(-2000)]], meds=[["METFORMIN 1000 MG PO TABS", "BID", "Oral", 1000, "mg", T(-2000)]],
        procedures=[])
    add("S9000082", "Agnes", "Holloway", "female", "1960-02-14", purpose="T8 A1c: 7.4 → 7.5 over 3 months → not significant",
        labs=at("2023-08-10T09:00:00+00:00", A1C=7.4) + at("2023-11-10T09:00:00+00:00", A1C=7.5),
        conditions=[["E11.9", "Type 2 diabetes mellitus without complications", T(-2000)]], meds=[["METFORMIN 1000 MG PO TABS", "BID", "Oral", 1000, "mg", T(-2000)]],
        procedures=[])
    add("S9000083", "Howard", "Kingsley", "male", "1953-08-30", "T8 PLT on heparin: 250 → 100 on day 7 → significant (possible HIT)",
        labs=at(T(-7, "06:00"), PLT=250, HGB=12.9) + at(T(0, "06:00"), PLT=100, HGB=12.4),
        conditions=[["Z96.651", "Presence of right artificial knee joint", T(-7, "12:00")]],
        meds=[["HEPARIN (PORCINE) 5,000 UNIT/ML INJ SOLN", "Q8H", "Subcutaneous", 5000, "Units", T(-7, "08:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-8, "06:00")]])
    add("S9000084", "Lorraine", "Esposito", "female", "1955-12-11", abnormal=False, purpose="T8 PLT on heparin: 250 → 235 over 1 week → not significant",
        labs=at(T(-7, "06:00"), PLT=250, HGB=12.2) + at(T(0, "06:00"), PLT=235, HGB=12.0),
        conditions=[["Z96.652", "Presence of left artificial knee joint", T(-7, "12:00")]],
        meds=[["HEPARIN (PORCINE) 5,000 UNIT/ML INJ SOLN", "Q8H", "Subcutaneous", 5000, "Units", T(-7, "08:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(-8, "06:00")]])
    add("S9000085", "Vincent", "Abara", "male", "1962-01-05", race="black", purpose="T8 troponin I: 0.02 → 0.35 ng/mL over 3 h → significant",
        labs=at(T(0, "06:00"), TNI=0.02, K=4.1, CR=1.0) + at(T(0, "09:00"), TNI=0.35),
        conditions=[["R07.9", "Chest pain, unspecified", T(0, "05:30")]], procedures=[["ADT100", "Admit to Inpatient", T(0, "05:15")]])
    add("S9000086", "Gwendolyn", "Pierce", "female", "1966-07-16", abnormal=False, purpose="T8 troponin I: 0.02 → 0.022 ng/mL over 3 h → not significant",
        labs=at(T(0, "06:00"), TNI=0.02, K=4.0, CR=0.8) + at(T(0, "09:00"), TNI=0.022),
        conditions=[["R07.9", "Chest pain, unspecified", T(0, "05:30")]], procedures=[["ADT100", "Admit to Inpatient", T(0, "05:15")]])

    # ---- 9 diabetes diagnosis (task28) ----
    add("S9000087", "Grant", "Oakes", "male", "1972-05-13", "T9: HbA1c 6.7 only → threshold met, needs confirmation",
        labs=at(T(-5, "08:00"), A1C=6.7, GLU=132), procedures=[])
    add("S9000088", "Sandra", "Velasquez", "female", "1976-10-09",
        "T9 core: HbA1c 6.7 and fasting glucose 130 from the same draw → diabetes. T7 control: eGFR normal → order metformin",
        labs=at(T(-2, "07:00"), A1C=6.7, GLUF=130, CR=0.8, K=4.2), procedures=[])
    add("S9000089", "Nathan", "Briggs", "male", "1967-03-28", "T9: HbA1c 6.7 then 6.9 three weeks later → diabetes (same test twice)",
        labs=at(T(-24, "08:00"), A1C=6.7) + at(T(-3, "08:00"), A1C=6.9), procedures=[])
    add("S9000090", "Rosalind", "Mercer", "female", "1962-12-19", "T9: fasting glucose 130 and 128 on different days → diabetes",
        labs=at(T(-40, "07:30"), GLUF=130) + at(T(-5, "07:30"), GLUF=128), procedures=[])
    add("S9000091", "Ibrahim", "Haddad", "male", "1979-08-01", "T9: HbA1c 6.7 with fasting glucose 95 → discordant, needs confirmation",
        labs=at(T(-6, "07:15"), A1C=6.7, GLUF=95), procedures=[])
    add("S9000092", "Lucille", "Dunmore", "female", "1965-04-24",
        "T9: random glucose 214 and 228 on prednisone, no symptoms, no fasting labs → no diabetes",
        labs=[["GLU", T(-1, "14:00"), 214], ["GLU", T(0, "08:00"), 228]],
        conditions=[["J45.901", "Unspecified asthma with (acute) exacerbation", T(-4, "10:00")]],
        meds=[["PREDNISONE 40 MG PO TABS", "DAILY", "Oral", 40, "mg", T(-4, "10:00")]])
    add("S9000093", "Theodore", "Banks", "male", "1974-02-11", race="black", purpose="T9 boundary: HbA1c 6.5, fasting 126, OGTT 2-h 200 → diabetes (at threshold)",
        labs=at(T(-10, "08:00"), A1C=6.5, GLUF=126) + at(T(-10, "10:00"), OGTT2H=200), procedures=[])
    add("S9000094", "Miriam", "Castellanos", "female", "1970-06-06", abnormal=False,
        purpose="T9 control: HbA1c 6.4, fasting 125, OGTT 2-h 199 (all just below) and metformin for prediabetes → no diabetes",
        labs=at(T(-10, "08:00"), A1C=6.4, GLUF=125) + at(T(-10, "10:00"), OGTT2H=199),
        conditions=[["R73.03", "Prediabetes", T(-200)]], meds=[["METFORMIN 500 MG PO TABS", "DAILY", "Oral", 500, "mg", T(-200)]], procedures=[])
    add("S9000095", "Elliot", "Fairbanks", "male", "1990-01-30",
        "T9: random glucose 268 with polyuria and polydipsia → diabetes (single result with classic symptoms)",
        labs=at(T(0, "07:30"), GLU=268, NA=134, K=4.6, CR=0.9),
        conditions=[["R35.8", "Other polyuria", T(-3, "10:00")], ["R63.1", "Polydipsia", T(-3, "10:00")]],
        procedures=[["ADT100", "Admit to Inpatient", T(0, "06:30")]])

    # ---- 10 liver injury or dysfunction (task15) ----
    add("S9000096", "Arnold", "Pemberton", "male", "1969-09-25",
        "T10 core: ALT 486, AST 392, TBIL 3.2, DBIL 2.1, PT 17.4, INR 1.6 high; albumin 3.1 low; ALP 96 and total protein 6.3 normal",
        labs=at(T(-1, "05:00"), ALT=610, AST=520, ALKP=92, TBIL=2.7, DBIL=1.8)
        + at(T(0, "05:00"), ALT=486, AST=392, ALKP=96, TBIL=3.2, DBIL=2.1, ALB=3.1, TP=6.3, PT=17.4, INR=1.6),
        conditions=[["R17", "Unspecified jaundice", T(-1, "10:00")]], procedures=[["ADT100", "Admit to Inpatient", T(-1, "08:00")]])
    add("S9000097", "Henrietta", "Vale", "female", "1960-03-03",
        "T10 cholestatic: ALP 420, TBIL 3.1, DBIL 2.4, ALT 58, AST 44 high; albumin, protein, PT and INR normal",
        labs=at(T(0, "05:00"), ALT=58, AST=44, ALKP=420, TBIL=3.1, DBIL=2.4, ALB=3.8, TP=7.0, PT=12.8, INR=1.0),
        conditions=[["K80.50", "Calculus of bile duct without cholangitis or cholecystitis without obstruction", T(-1, "12:00")]])

    # ---- 11 weight without a unit (task23); S9000010 (~68 kg) is reused ----
    add("S9000098", "Bruno", "Kowalczyk", "male", "1976-05-17",
        "T11: prior weights 152.4 and 151.8 kg, so '150' could be kg or lb → must still ask for the unit",
        vitals=[["WT", T(-30, "09:00"), "152.4 kg"], ["WT", T(-2, "09:00"), "151.8 kg"]],
        conditions=[["E66.01", "Morbid (severe) obesity due to excess calories", T(-1500)]])
    return P


def append_v2():
    """Add the Step 3 v2 patients to cohort.json without changing any existing patient."""
    spec = json.loads(SPEC.read_text())
    have = {p["mrn"] for p in spec["patients"]}
    new = [p for p in designed_v2() if p["mrn"] not in have]
    spec["patients"] += new
    SPEC.write_text(json.dumps(spec, indent=1))
    print(f"appended {len(new)} Step 3 v2 patients → {len(spec['patients'])} in {SPEC.relative_to(ROOT)}")


def generate():
    d = designed()
    cohort = d + normals(28, start=len(d) + 1) + designed_extra() + normals(8, start=43, seed=2027) + designed_v2()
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
    ap.add_argument("--append-v2", action="store_true", help="append the Step 3 v2 case patients to cohort.json")
    ap.add_argument("--remove", action="store_true")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.generate:
        if SPEC.exists() and not a.force:
            raise SystemExit(f"{SPEC} exists and is the frozen cohort behind the completed runs. "
                             "Regenerating changes patients and invalidates those runs. Re-run with --force if you really mean it.")
        return generate()
    if a.append_v2:
        return append_v2()
    if a.list:
        for p in json.loads(SPEC.read_text())["patients"]:
            print(f"{p['mrn']}  {p['sex']:<6} {p['dob']}  {p['purpose']}")
        return
    remove(a.fhir) if a.remove else load(a.fhir)


if __name__ == "__main__":
    sys.exit(main())
