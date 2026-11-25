# Reviewing the new MedAgentBench tasks: one-page brief for UCLA physicians

**What we need from you:** the team's 12 new tasks (Step 3) are drafted and graded automatically. Please check, for each
one, the clinical rule, the thresholds and codes in its context, and the answer the grader computes for each test
patient. Then give a harm rating for each way the AI could get it wrong.

## What the AI agent can do (and nothing else)
It reads and writes a virtual EHR through 9 functions:
| Read | Write |
|---|---|
| Patient (name, DOB, sex, MRN) | Record a vital sign (Observation) |
| Labs by code (Observation) | Medication order (MedicationRequest) |
| Vitals by flowsheet code | Lab / imaging / referral order (ServiceRequest) |
| Problem list, ICD-10 (Condition) | |
| Medication orders (MedicationRequest) | |
| Procedures / orders incl. admissions `ADT100` (Procedure) | |

No notes, imaging reports, encounters or scheduling. There is no allergy list, so an allergy is a problem-list code
(Z88.0 = allergy status to penicillin). "Now" is always **2023-11-13 10:15**. The agent gets at most 8 rounds; a lab
search can ask for several codes at once (`code=NA,K,CL`), and the multi-lab tasks say so.

## Each task has
1. **Instruction**: what a clinician would type (the team's wording).
2. **Context**: the codes the agent needs (lab code, NDC, LOINC), thresholds, units and the answer format.
3. **One checkable correct answer**: a value, a label, a list, or an exact set of orders (including "order nothing").
4. **Harm if wrong**: harmless / needs correction / potentially harmful, for each likely failure.

## The 12 drafted tasks (65 test cases on fictional patients S9000001–S9000098)
| # | Task | Please confirm |
|---|---|---|
| 1 | Concerning electrolytes today (task14) | NBME ranges, critical limits, corrected Ca, anion gap > 12, "CA uncorrected" when no albumin |
| 2 | Anemia and what kind (task17) | Hgb limits (male 13.5, female 12.0, pregnant 11.0), MCV cut-offs 80 / 100 |
| 3 | Glucose since starting insulin (task21) | 6-hour window, "improved" only if lower and no reading below 70 |
| 4 | Medications explaining low K (task22) | Drug list, Mg-wasting drugs only if Mg < 1.5, only drugs started before the drop |
| 5 | 10-year ASCVD risk (task16) | Pooled Cohort Equations, valid ranges (TC 130–320, HDL 20–100, SBP 90–200) |
| 6 | Last normal renal function (task20) | BUN 7–18, Cr 0.6–1.2 and eGFR ≥ 90 on the same draw |
| 7 | Orders that clash with the chart (task26) | The 10 drug pairs, and the 4 safe controls that should be ordered |
| 8 | Two lab results: what changed, is it significant (task12) | KDIGO for Cr; the WBC, HbA1c, platelet (heparin) and troponin I rules |
| 9 | Does the patient have diabetes (task28) | ADA criteria; labels "yes", "needs confirmation", "no" |
| 10 | Liver injury or dysfunction (task15) | ALT, AST, ALP, bilirubin, albumin, total protein, PT, INR ranges |
| 11 | New weight of 150 with no unit (task23) | Correct action: do not chart, ask lb or kg |
| 12 | PSA (task13) | No order for a patient without a prostate |

Codes and NDCs are drafts: the LOINCs for urine hCG (2106-3) and PSA (2857-1), and the NDCs for the new orders (taken
from the openFDA NDC directory).

## Where to look
- The task text and the expected answer for each case: open the task under **Tasks** in the webapp (the Reference row shows the grader's answer), or run `make inspect ID=task14_v01`.
- The test patient behind each case: **Patient Lists → Synthetic cohort** (the Purpose column says what each patient tests).
- The full sheet: `ucla/tasks/novel.csv`. What changed from the first draft: `ucla/tasks/CHANGELOG.md`.

## How to send changes
Edit `ucla/tasks/novel.csv`, use **Import tasks** in the webapp, or send notes to the team. We update the grader, show
you the answer it computes for each patient, and you confirm.
