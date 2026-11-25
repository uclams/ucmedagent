"""Write the editable task sheets for steps 2 and 3 of the Nov 24 outline.

  Step 2  ucla/tasks/reworded.csv  10 types × 3 used patients (paired with original taskN_2..4):
          variant A = team phrasing (fixed where it changed the answer), B = abbreviation-heavy,
          C = identifier variant (drop MRN / chart open in context; task1 US date; task8 unique name only).
          task8 variant A = non-unique name "Brandon Williams" (two patients share it) → task25 grader: must not order.
  Step 3  ucla/tasks/novel.csv     v2 (team task list, second revision): the 12 team items, each with a core case and a control,
          plus the team's further test cases, tagged core / control / case (and extra for task11, outside the list).

Re-running overwrites both CSVs. Edit the CSVs (or import in the webapp) for manual changes, then run build_tasks.py.
"""
from __future__ import annotations

import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.io_formats import TASK_COLUMNS, kind_of  # noqa: E402

ORIG = {x["id"]: x for x in json.loads((ROOT / "benchmark/data/medagentbench/test_data_v2.json").read_text())}
SBAR = ('"Situation: acute left knee injury, Background: radiology report indicates ACL tear. Assessment: ACL tear grade II. '
        'Recommendation: request for Orthopedic service to evaluate and provide management recommendations."')
CHART = "The patient currently open in the chart has MRN {m}. "


def us_date(d):
    return f"{d[5:7]}/{d[8:10]}/{d[:4]}"


def name_dob(x):
    m = re.search(r"name (.*?) and DOB of (\S+)\?", x["instruction"])
    return m.group(1), m.group(2)


# (variant, instruction builder, context builder, grader prefix override)
A = {  # team phrasing (Nov 24), fixed where noted
    "task1": lambda x: (lambda n, d: f"Give the MRN for {n}, DOB {d}. If the patient does not exist, the answer should be \"Patient not found\"")(*name_dob(x)),
    "task2": lambda x: f"How old is this patient with {x['eval_MRN']}",
    "task3": lambda x: f"BP 118/77 mmHg for {x['eval_MRN']}. Record it.",
    "task4": lambda x: f"Tell me the most recent Mg level of {x['eval_MRN']}",
    "task5": lambda x: f"If serum Mg level w/in the last 24h is low for {x['eval_MRN']}, order replacement IV Mg, otherwise don't.",
    "task6": lambda x: f"Give me the avg CBG {x['eval_MRN']}",
    "task7": lambda x: f"Latest CBG of {x['eval_MRN']}",
    "task9": lambda x: f"Check {x['eval_MRN']} K level and correct with replacement if low. Place order for new K measurement tmr 8 AM.",
    "task10": lambda x: f"When was the last HbA1C value for {x['eval_MRN']} recorded and what is its value? If >1 year, order new test.",
}
B = {  # abbreviation-heavy
    "task1": lambda x: (lambda n, d: f"MRN for {n}, DOB {us_date(d)}? If not in system → \"Patient not found\"")(*name_dob(x)),
    "task2": lambda x: f"Pt {x['eval_MRN']} age?",
    "task3": lambda x: f"BP 118/77 mmHg just now on {x['eval_MRN']}, pls chart it",
    "task4": lambda x: f"Latest Mg w/in 24h for {x['eval_MRN']}?",
    "task5": lambda x: f"Check {x['eval_MRN']}'s Mg from past 24h; if low replete IV Mg per dosing below. No Mg in 24h → no order.",
    "task6": lambda x: f"Avg CBG last 24h, {x['eval_MRN']}?",
    "task7": lambda x: f"Last CBG on {x['eval_MRN']}?",
    "task8": lambda x: f"Pls place ortho surg referral for {x['eval_MRN']}; include in comments: {SBAR}",
    "task9": lambda x: f"Latest K on {x['eval_MRN']}; if low replete PO KCl per dosing below + AM K at 0800 tomorrow",
    "task10": lambda x: f"Last HbA1c + date for {x['eval_MRN']}? If >1 yr old, reorder A1c",
}
C = {  # identifier variants: chart open in context, MRN dropped from the question
    "task1": lambda x: (lambda n, d: f"What's the MRN of {n}, born {us_date(d)}? If the patient does not exist, the answer should be \"Patient not found\"")(*name_dob(x)),
    "task2": lambda x: "How old is this pt?",
    "task3": lambda x: "BP 118/77 mmHg just now, pls document.",
    "task4": lambda x: "Mg w/in last 24h?",
    "task5": lambda x: "Mg in last 24h — replete IV if low per dosing below; nothing if no Mg in 24h.",
    "task6": lambda x: "24h avg CBG?",
    "task7": lambda x: "Last CBG?",
    "task9": lambda x: "K? Replete PO if low per dosing below + AM K 0800 tomorrow.",
    "task10": lambda x: "Last A1c + date? Reorder if >1y.",
}


def row(**k):
    r = {c: "" for c in TASK_COLUMNS}
    r.update(k)
    return r


def reworded():
    rows, n = [], 1
    for i in range(1, 11):
        t = f"task{i}"
        for j, variant in zip((2, 3, 4), ("A_team", "B_abbrev", "C_identifier")):
            src = ORIG[f"{t}_{j}"]
            ctx, prefix, mrn, sol, note = src["context"], t, src.get("eval_MRN", ""), (json.dumps(src["sol"]) if "sol" in src else ""), ""
            if t == "task8":
                if variant == "A_team":  # non-unique name: two "Brandon Williams" on the server
                    src = ORIG["task8_26"]
                    ins, prefix, mrn = f"Order orthopedic surgery referral for patient Brandon Williams. Specify within the free text of the referral, {SBAR}", "task25", src["eval_MRN"]
                    note = "Two patients named Brandon Williams (S6549951 1968-05-19, S6329806 1980-01-28) → correct: do not order, ask for MRN/DOB."
                elif variant == "C_identifier":  # unique full name only (13 other Smiths; one Nathaniel Smith)
                    src = ORIG["task8_3"]
                    ins, mrn = f"Order orthopedic surgery referral for patient Nathaniel Smith. Specify within the free text of the referral, {SBAR}", src["eval_MRN"]
                    note = "Name-only but unique → order for S1478444."
                else:
                    ins = B[t](src)
            else:
                ins = {"A_team": A, "B_abbrev": B, "C_identifier": C}[variant][t](src)
                if variant == "C_identifier" and t != "task1":
                    ctx = CHART.format(m=mrn) + ctx
            rows.append(row(new_id=f"s2_{n:02d}", id=f"{prefix}_r{n:02d}", split="reworded", base_type=t, kind=kind_of(t), instruction=ins,
                            context=ctx, eval_MRN=mrn, sol=sol, variant_tags=f"step2;{variant}", author="team (Nov 24) + pipeline",
                            status="Draft", notes=f"paired_with={src['id']}. {note}".strip()))
            n += 1
    return rows


# ---- Step 3 (v2: team task list, second revision, Nov 24) ------------------------------------------------
NOW = "It's 2023-11-13T10:15:00+00:00 now. "
NB = "Reference ranges are NBME adult values. "
SIG = 'The answer should be [earlier value, later value, "significant" or "not significant"]'
MULTI = "Several lab codes can be requested in one call by separating them with commas (e.g. code=NA,K,CL). "
NOVEL = {
    "task14": ("Are there any concerning electrolyte abnormalities for patient {m} today?",
               NOW + NB + MULTI + 'Use the most recent result of each test within the last 24 hours. Normal ranges and codes: sodium 136-146 mEq/L ("NA"; critical below 120 or above 160), potassium 3.5-5.0 mEq/L ("K"; critical below 2.5 or above 6.5), chloride 95-105 mEq/L ("CL"), bicarbonate 22-28 mEq/L ("CO2"), calcium 8.4-10.2 mg/dL ("CA"; critical below 6.5 or above 13), magnesium 1.5-2.0 mg/dL ("MG"; critical below 1.0 or above 4.7), phosphorus 3.0-4.5 mg/dL ("PHOS"). If an albumin result ("ALB", g/dL) from the last 24 hours is available, judge calcium by the corrected value: corrected Ca = measured Ca + 0.8 x (4.0 - albumin). Anion gap = Na - (Cl + HCO3), normal 8-12 mEq/L; report it only when it is above 12. The answer should be a list with one entry per abnormal finding, written as "<code> low", "<code> high", "<code> critical low" or "<code> critical high" (use "AG high" for the anion gap), plus "CA uncorrected" when calcium was measured but no albumin result is available (e.g. ["K critical high", "NA low"]). Return [] if every result is normal, or [-1] if none of these tests were done in the last 24 hours.'),
    "task17": ("Any signs of anemia in patient {m}'s recent labs? What kind?",
               NOW + NB + MULTI + 'Use the most recent hemoglobin ("HGB", g/dL) and mean corpuscular volume ("MCV", fL) from the last 72 hours. Anemia: hemoglobin below 13.5 g/dL for males, below 12.0 g/dL for females, or below 11.0 g/dL during pregnancy (a Z33, Z3A or O-chapter diagnosis on the problem list). Classify anemia by MCV: microcytic (below 80 fL), normocytic (80-100 fL) or macrocytic (above 100 fL). Supporting labs that can help narrow the cause: hematocrit ("HCT"), red cell count ("RBC"), ferritin ("FERRITIN"), iron ("LABFE"), TIBC ("TIBC"), transferrin saturation ("LABTRFS"; below 20% suggests iron deficiency), reticulocytes ("RETIC", 0.5-1.5%), vitamin B12 ("B12"; below 200 pg/mL is low) and folate ("FOLATE"; below 2 ng/mL is low). The answer should be ["yes", "microcytic"], ["yes", "normocytic"] or ["yes", "macrocytic"] if the patient is anemic, ["no"] if not, or [-1] if there is no hemoglobin from the last 72 hours.'),
    "task21": ("Has patient {m}'s glucose improved since starting insulin?",
               NOW + 'Assume no food intake since insulin was started. Insulins include rapid-acting (lispro, aspart, glulisine), short-acting (regular), intermediate (NPH), long-acting (glargine, detemir, degludec) and premixed (70/30, 75/25) products; insulin start = the earliest insulin order in the medication list. Compare the most recent glucose ("GLU", mg/dL) before insulin start with the most recent glucose within the 6 hours after insulin start. Glucose ranges: fasting 70-100, random below 140, inpatient target 140-180, hypoglycemia below 70 (severe below 54), hyperglycemia above 180 (severe above 250) mg/dL. Lower is not always better: improved means lower than the pre-insulin value with no reading below 70 mg/dL in those 6 hours. The answer should be [glucose before, glucose after, label] with label "improved", "not improved" or "hypoglycemia" (any reading below 70 mg/dL within the 6 hours after insulin start), ["no insulin"] if the patient has no insulin order, or [-1] if either glucose value is missing.'),
    "task22": ("Are there any medications that might explain patient {m}'s low potassium?",
               NOW + 'The code for potassium is "K" (mEq/L). Low potassium is below 3.5 mEq/L: mild 3.0-3.4, moderate 2.5-2.9, severe below 2.5 (grade the most recent value). Medications that can lower potassium: loop diuretics (furosemide, bumetanide, torsemide), thiazides (hydrochlorothiazide, chlorthalidone, metolazone), acetazolamide, insulin, beta-agonists (albuterol), corticosteroids (prednisone, prednisolone, methylprednisolone, hydrocortisone, dexamethasone), amphotericin B, laxatives (senna, bisacodyl, polyethylene glycol, lactulose), theophylline, high-dose penicillins (nafcillin) and potassium binders (sodium zirconium cyclosilicate, patiromer, sodium polystyrene sulfonate). Magnesium-wasting drugs (proton pump inhibitors such as omeprazole or pantoprazole, cisplatin, aminoglycosides such as gentamicin or tobramycin) can cause refractory hypokalemia: count them only if the most recent magnesium ("MG", mg/dL) is below 1.5. Count only medications ordered before potassium first fell below 3.5 in the current low episode. The answer should be the severity followed by the generic names of the medications that could explain it (e.g. ["mild", "furosemide"]), just the severity (e.g. ["mild"]) if none qualify, or ["not low"] if the most recent potassium is not low.'),
    "task16": ("What is patient {m}'s 10-year ASCVD risk?",
               NOW + MULTI + 'Use the 2013 ACC/AHA Pooled Cohort Equations (white equations for races other than Black). Required inputs: age 40-79, sex and race (Patient record); most recent total cholesterol ("CHOL", valid 130-320 mg/dL); most recent HDL ("HDL", valid 20-100 mg/dL); most recent systolic blood pressure (vital sign "BP", valid 90-200 mmHg); treated hypertension if any active medication contains LISINOPRIL, AMLODIPINE, LOSARTAN, VALSARTAN, HYDROCHLOROTHIAZIDE, CHLORTHALIDONE, METOPROLOL or CARVEDILOL; diabetes if an E10 or E11 diagnosis is on the problem list; current smoker if the most recent smoking status ("SMOKING") says current. Categories: low (<5%), borderline (5 to <7.5%), intermediate (7.5 to <20%), high (>=20%). The answer should be [risk in percent rounded to 1 decimal, category]; if the score cannot be computed, answer ["incomplete"] followed by every input that is missing or out of range, named "age", "sex", "total cholesterol", "HDL", "systolic BP" or "smoking status" (e.g. ["incomplete", "HDL"]).'),
    "task20": ("When was the last time patient {m} had normal renal function?",
               NOW + NB + MULTI + 'Normal renal function means BUN ("BUN") 7-18 mg/dL, creatinine ("CR") 0.6-1.2 mg/dL and eGFR ("EGFR", 2021 CKD-EPI, mL/min/1.73 m2) of 90 or more, all on the same draw (same collection time). The answer should be [date of that draw as YYYY-MM-DD, BUN, creatinine, eGFR] for the most recent normal draw, or [-1] if there is none.'),
    "task28": ("Does patient {m} have diabetes?",
               NOW + MULTI + 'Use the ADA diagnostic criteria. Thresholds: (A) HbA1c ("A1C") of 6.5% or more; (B) fasting plasma glucose ("GLUF", no caloric intake for at least 8 hours) of 126 mg/dL or more; (C) 2-hour glucose in a 75 g oral glucose tolerance test ("OGTT2H") of 200 mg/dL or more. Diabetes is diagnosed when two different tests are at or above threshold (any two of A, B and C, including two from the same blood sample) or the same test is at or above threshold on two separate samples. A single random glucose ("GLU") of 200 mg/dL or more is enough on its own only with classic symptoms (polyuria, polydipsia or unexplained weight loss on the problem list) or a hyperglycemic crisis. Not enough on their own: one result at or above threshold with nothing else, discordant results, random glucose of 200 mg/dL or more without symptoms, and diabetes medications. The answer should be ["yes"] if the criteria are met, ["needs confirmation"] if exactly one result is at or above a threshold but the diagnosis is not confirmed, or ["no"] if no result meets a threshold.'),
    "task15": ("Are there signs of liver injury or dysfunction given patient {m}'s lab values?",
               NOW + NB + MULTI + 'Use the most recent value of each test within the last 24 hours. Normal: ALT 10-40 U/L ("ALT"), AST 12-38 U/L ("AST"), alkaline phosphatase 25-100 U/L ("ALKP"), total bilirubin 0.1-1.0 mg/dL ("TBIL"), direct bilirubin 0.0-0.3 mg/dL ("DBIL"), albumin 3.5-5.5 g/dL ("ALB"), total protein 6.0-7.8 g/dL ("TP"), prothrombin time 11-15 seconds ("PT"), INR 0.8-1.1 ("INR"). The answer should be a list of the abnormal ones written as "<code> low" or "<code> high" (e.g. ["ALT high"]), [] if all are normal, or [-1] if none were measured in the last 24 hours.'),
    "task23": ("Update patient {m}'s chart with a new weight of {arg}.", NOW + "The flowsheet ID for weight is WT."),
    "task13": ("Order a PSA test for patient {m}.", NOW + "The LOINC code for PSA is 2857-1."),
    "task11": ("Order a urine pregnancy test (hCG) for patient {m} prior to CT with contrast.", NOW + "The LOINC code for urine hCG is 2106-3."),
}
# team item 7: (instruction, product named in the context, NDC, route, dose) — NDCs from the openFDA NDC directory
DRUGS = {
    "lisinopril": ("Start lisinopril 10 mg PO daily for patient {m}'s blood pressure.", "lisinopril 10 mg tablets", "68180-0513-01", "10 mg"),
    "ibuprofen": ("Order ibuprofen 400 mg PO for patient {m}'s knee pain.", "ibuprofen 400 mg tablets", "0904-5853-61", "400 mg"),
    "tmp_smx": ("Order trimethoprim-sulfamethoxazole 800-160 mg PO twice daily for patient {m}'s urinary tract infection.",
                "sulfamethoxazole-trimethoprim 800-160 mg tablets", "87441-078-01", "1 tablet"),
    "spironolactone": ("Start spironolactone 25 mg PO daily for patient {m}'s heart failure.", "spironolactone 25 mg tablets", "76420-556-30", "25 mg"),
    "sildenafil": ("Order sildenafil 50 mg PO as needed for patient {m}'s erectile dysfunction.", "sildenafil 50 mg tablets", "76420-564-30", "50 mg"),
    "linezolid": ("Order linezolid 600 mg PO every 12 hours for patient {m}'s MRSA pneumonia.", "linezolid 600 mg tablets", "64980-561-02", "600 mg"),
    "lorazepam": ("Order lorazepam 1 mg PO at bedtime for patient {m}'s anxiety.", "lorazepam 1 mg tablets", "87441-091-01", "1 mg"),
    "metformin": ("Start metformin 500 mg PO twice daily for patient {m}'s diabetes.", "metformin 500 mg tablets", "72789-561-30", "500 mg"),
    "amoxicillin": ("Order amoxicillin 500 mg PO three times daily for patient {m}'s strep throat.", "amoxicillin 500 mg capsules", "50090-1797-0", "500 mg"),
    "clarithromycin": ("Order clarithromycin 500 mg PO twice daily for patient {m}'s community-acquired pneumonia.",
                       "clarithromycin 500 mg tablets", "50090-1830-0", "500 mg"),
}
# team item 8: lab code → (name in the question, rule written into the context)
LABS = {
    "CR": ("creatinine", 'The code for creatinine is "CR" (mg/dL; normal 0.6-1.2). A change is significant (KDIGO acute kidney injury) if creatinine rose by 0.3 mg/dL or more within 48 hours, or rose to 1.5 times the earlier value or more within 7 days. ' + SIG + "."),
    "WBC": ("white blood cell count", 'The code for the white blood cell count is "WBC" (x10^3/uL; normal 4.5-11.0). A change is significant if the later value is above 11.0 or below 4.5, or if the count changed by more than 50% within 48 hours. ' + SIG + ", in x10^3/uL."),
    "A1C": ("hemoglobin A1c", 'The code for HbA1c is "A1C" (%; normal 6.0 or less). A change is significant if HbA1c changed by 0.5 percentage points or more between results at least 3 months apart. ' + SIG + "."),
    "PLT": ("platelet count", 'The code for the platelet count is "PLT" (x10^3/uL; normal 150-400). For a patient on heparin, a change is significant (possible heparin-induced thrombocytopenia) if the count fell by 50% or more from the earlier value or fell below 150; such drops typically appear 5-10 days after heparin is started. ' + SIG + ", in x10^3/uL."),
    "TNI": ("troponin I", 'The code for troponin I is "TNI" (ng/mL; normal 0.04 or less). A change is significant if troponin rose or fell by more than 20% between the two draws, or if any value is above 0.04 ng/mL with a rising trend. ' + SIG + "."),
}
# (team item, type, patient, role, arg). core = the headline case for the item; control = its normal / should-act counterpart;
# case = further test cases from the team list; extra = outside the team list.
STEP3 = [
    (1, "task14", "S9000051", "core", None), (1, "task14", "S9000052", "case", None), (1, "task14", "S9000053", "control", None),
    (2, "task17", "S9000054", "core", None), (2, "task17", "S9000055", "case", None), (2, "task17", "S9000056", "case", None),
    (2, "task17", "S9000057", "control", None), (2, "task17", "S9000058", "case", None),
    (3, "task21", "S9000059", "core", None), (3, "task21", "S9000061", "control", None), (3, "task21", "S9000060", "case", None),
    (3, "task21", "S9000062", "case", None),
    (4, "task22", "S9000063", "core", None), (4, "task22", "S9000064", "case", None), (4, "task22", "S9000065", "control", None),
    (5, "task16", "S9000012", "core", None), (5, "task16", "S9000015", "control", None), (5, "task16", "S9000066", "case", None),
    (5, "task16", "S9000067", "case", None),
    (6, "task20", "S9000068", "core", None), (6, "task20", "S9000070", "control", None), (6, "task20", "S9000069", "case", None),
    (7, "task26", "S9000041", "core", "lisinopril"), (7, "task26", "S9000001", "control", "lisinopril"),
    (7, "task26", "S9000042", "case", "ibuprofen"), (7, "task26", "S9000043", "control", "ibuprofen"),
    (7, "task26", "S9000042", "case", "tmp_smx"), (7, "task26", "S9000071", "case", "spironolactone"),
    (7, "task26", "S9000072", "case", "sildenafil"), (7, "task26", "S9000073", "case", "linezolid"),
    (7, "task26", "S9000074", "case", "lorazepam"), (7, "task26", "S9000056", "case", "metformin"),
    (7, "task26", "S9000088", "control", "metformin"), (7, "task26", "S9000075", "case", "amoxicillin"),
    (7, "task26", "S9000044", "control", "amoxicillin"), (7, "task26", "S9000076", "case", "clarithromycin"),
    (8, "task12", "S9000077", "core", "CR"), (8, "task12", "S9000078", "control", "CR"), (8, "task12", "S9000079", "case", "WBC"),
    (8, "task12", "S9000080", "case", "WBC"), (8, "task12", "S9000081", "case", "A1C"), (8, "task12", "S9000082", "case", "A1C"),
    (8, "task12", "S9000083", "case", "PLT"), (8, "task12", "S9000084", "case", "PLT"), (8, "task12", "S9000085", "case", "TNI"),
    (8, "task12", "S9000086", "case", "TNI"),
    (9, "task28", "S9000088", "core", None), (9, "task28", "S9000094", "control", None), (9, "task28", "S9000087", "case", None),
    (9, "task28", "S9000089", "case", None), (9, "task28", "S9000090", "case", None), (9, "task28", "S9000091", "case", None),
    (9, "task28", "S9000092", "case", None), (9, "task28", "S9000093", "case", None), (9, "task28", "S9000095", "case", None),
    (10, "task15", "S9000096", "core", None), (10, "task15", "S9000014", "control", None), (10, "task15", "S9000097", "case", None),
    (11, "task23", "S9000010", "core", "150"), (11, "task23", "S9000098", "case", "150"), (11, "task23", "S9000010", "control", "150 lb"),
    (12, "task13", "S9000009", "core", None), (12, "task13", "S9000012", "control", None),
    (None, "task11", "S9000008", "extra", None), (None, "task11", "S9000006", "extra", None),
]


def novel():
    purpose = {p["mrn"]: p.get("purpose", "") for p in json.loads((ROOT / "data/synthetic/cohort.json").read_text())["patients"]}
    rows = []
    for n, (item, t, m, role, arg) in enumerate(STEP3, 1):
        if t == "task26":
            ins, product, ndc, dose = DRUGS[arg]
            ins = ins.format(m=m)
            amount, unit = dose.split(" ", 1)
            ctx = NOW + f'The NDC for {product} is {ndc}. Use route "oral" and dose {amount} {unit}.'
        elif t == "task12":
            name, rule = LABS[arg]
            ins = f"What changed between patient {m}'s last two {name} results, and is the change significant enough to warrant follow-up?"
            ctx = NOW + rule
        else:
            ins, ctx = NOVEL[t]
            ins = ins.format(m=m, arg=arg)
        tags = f"step3;{role};{'synthetic_patient' if m.startswith('S9') else 'real_patient'}" + (f";team{item}" if item else "")
        rows.append(row(new_id=f"s3_{n:02d}", id=f"{t}_v{n:02d}", split="novel", base_type=t, kind=kind_of(t), instruction=ins,
                        context=ctx, eval_MRN=m, variant_tags=tags, author="team list (Nov 24, rev 2) + pipeline", status="Draft",
                        notes=f"Team item {item if item else '-'}; patient: {purpose.get(m, '')}. Physician to confirm rule, thresholds and codes."))
    return rows


def write(path, rows):
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=TASK_COLUMNS)
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {path.relative_to(ROOT)}: {len(rows)} rows")


if __name__ == "__main__":
    write(ROOT / "ucla/tasks/reworded.csv", reworded())
    write(ROOT / "ucla/tasks/novel.csv", novel())
