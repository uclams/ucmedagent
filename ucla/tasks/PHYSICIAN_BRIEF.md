# Writing a new MedAgentBench task: one-page brief for UCLA physicians

**What we need from you:** 5 look-up tasks and 5 action tasks (or fewer, refined from our drafts), each with a
clinical rule we can check automatically, plus a harm rating for each way the AI could get it wrong.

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

No notes, allergies, imaging reports, encounters, or scheduling. "Now" is always **2023-11-13 10:15**.

## Each task must have
1. **Instruction**: what a clinician would type.
2. **Context**: codes the agent needs (lab code, NDC, LOINC/SNOMED), thresholds, units, answer format.
3. **One checkable correct answer**: a value, a yes/no, or an exact set of orders (incl. "order nothing").
4. **Harm if wrong**: harmless / needs correction / potentially harmful, for each likely failure.

## Codes that exist on this server (100 charted patients)
- Labs (all 100 patients): CR, K, NA?/CL, CO2, BUN, GLU, CA, HGB, HCT, PLT, WBC, MG (74), A1C (some)
- Vitals: BP, SpO2, Temp (all 100)
- Problems (examples): N17.9 AKI (42), E87.6 hypokalemia (40), I10 HTN (36), J90 pleural effusion (42)
- Medications (examples): pantoprazole (53), KCl 20 mEq PO (44), acetaminophen, hydromorphone
- Procedures: ADT100 admit (87), IMGXR0023 chest XR (76), EKG5 12-lead ECG (83), LABMETB BMP (87)
Full table: `data/derived/coverage_codes.csv` (or the Coverage page in the webapp).

## Drafts already built (please edit or approve)
- **Pregnancy test / sex check** (action): order urine hCG prior to CT contrast; male → correct is **no order**; female control → order. *Confirm LOINC (placeholder 2106-3) and the age rule.*
- **Creatinine across encounters** (look-up): last CR >7 days before current admission vs latest CR; ±0.3 mg/dL = increased/decreased. *Confirm 7-day gap and threshold.*
- Ideas: AKI trend → AM BMP; platelets <50 → hold enoxaparin; fever ≥38.3 → blood cultures ×2; record HR + SpO₂;
  problem-list check (I10 / E87.6); last pantoprazole order date; last chest XR date; AKI on problem list + CR >2 → nephrology referral.

## How to send it
Fill rows new_31–40 on the team task sheet, or edit `ucla/tasks/novel.csv`, or use **Import tasks** in the webapp.
We turn each rule into a grader, show you the answer it computes for the chosen patient, and you confirm.
