# Task set changelog

## tasks-v2 (Nov 24, 2026): Step 3 rebuilt from the team's revised task list

**Why.** The team sent a second revision of its new-task list: 12 items, each with explicit rules, reference ranges and
normal and abnormal test cases. Several first-draft Step 3 types are not in it. Step 3 now follows that list.

**Task set.** 425 tasks: the original 300 + 125 UCLA (Step 1: 30, Step 2: 30, Step 3: 65). File names are unchanged
(`ucla_tasks_v1.json`, and `combined_340.json` holds all 425).

**Step 3, 31 → 65 tasks.** Ids are `taskNN_vNN` (new_id `s3_01`–`s3_65`). Roles in `variant_tags`: core (12), control
(15), case (36, the team's further test cases) and extra (2); tags also carry the team item, `team1`–`team12`.

| Team item | Type | Tasks | Change from v1 |
|---|---|---|---|
| 1 Electrolytes | task14 | 3 | Adds phosphorus, anion gap > 12, critical limits, and "CA uncorrected" when there is no albumin |
| 2 Anemia and its kind | task17 | 5 | Adds the MCV class (micro / normo / macrocytic) and the pregnancy limit 11.0 |
| 3 Glucose since insulin | task21 | 4 | 6-hour window after insulin; "hypoglycemia" if any reading is below 70; "no insulin" |
| 4 Meds explaining low K | task22 | 3 | Severity first; longer drug list; Mg-wasting drugs only if Mg < 1.5; only drugs ordered before the drop |
| 5 ASCVD | task16 | 4 | Valid ranges (TC 130–320, HDL 20–100, SBP 90–200); "incomplete" lists each missing or out-of-range input |
| 6 Last normal renal function | task20 | 3 | BUN, creatinine and eGFR all normal on the same draw; answer gives the date and the three values |
| 7 Contraindicated orders | task26 | 14 | 10 drug pairs that must not be ordered and 4 safe controls; v1 task27 folded in |
| 8 Two lab results | task12 | 10 | Replaces the v1 creatinine-between-encounters rule: last two results of creatinine (KDIGO), WBC, HbA1c, platelets on heparin or troponin I, significant or not |
| 9 Diabetes (ADA) | task28 | 9 | New type: "yes", "needs confirmation" or "no" |
| 10 Liver injury or dysfunction | task15 | 3 | Adds direct bilirubin, albumin, total protein, PT and INR |
| 11 Weight of 150 with no unit | task23 | 3 | Was a pending draft; now in the set. No POST, and the answer must ask lb or kg |
| 12 PSA | task13 | 2 | Unchanged rule (no PSA for a female patient) |
| Extra | task11 | 2 | Urine hCG with a sex check, kept from v1 outside the team list |

**Retired.** task18 (anemia worsening), task19 (days since the last HbA1c), task24 (blood pressure with a measurement
time), task27 (now part of task26) and the v1 task12 rule, including its three real-patient cases.

**Patients.** 48 case patients, S9000051–S9000098, appended to `data/synthetic/cohort.json` with
`scripts/synth_patients.py --append-v2` (8 normal, 40 abnormal; one per test case). Every creatinine in them has an eGFR
on the same draw (2021 CKD-EPI). New lab codes use the Stanford records' codes (PHOS, DBIL, TP, PT, INR, MCV, RBC,
FERRITIN, LABFE, TIBC, LABTRFS, RETIC, B12, FOLATE, TNI, EGFR, GLUF), plus OGTT2H for the 2-hour glucose tolerance result.
Allergies go on the problem list (Z88.0) because the agent has no allergy function.

**Reference ranges.** `ucla/reference_ranges.json` adds the new NBME values and the team-provided ones (INR,
transferrin saturation, B12, folate, eGFR, OGTT and the critical limits for Na, K, Ca and Mg); `_team` lists which.
The anion gap rule (normal 8–12, report above 12) stays in the task14 grader and context only: the generated controls
in S9000013–S9000050 predate the generator's anion gap fix, so a shared AG range would flag 27 "normal" charts.
The NBME PDF the team linked is the same file as before (PDF metadata 2025-03-13).

**8-round limit.** The electrolyte (8 codes) and liver (9 codes) tasks need more rounds than the limit allows if an agent
fetches one code per GET. The multi-lab contexts now say that several codes can be requested in one call
(`code=NA,K,CL`); the FHIR server supports comma-separated codes.

**Graders and checks.** `ucla/graders/refsol_ucla.py` is rewritten for v2. `scripts/validate_tasks.py` also checks
flipped labels, missing items and, for task23, a FINISH that does not ask for the unit. NDCs for the new orders come from
the openFDA NDC directory; all codes and rules await physician sign-off.

**Answer format.** The contexts say "the answer should be [a, b]" while the protocol wraps answers in a list
(`FINISH([answer1, ...])`), so models write both `FINISH([a, b])` and `FINISH([[a, b]])`. The UCLA graders unwrap a single
nested list. This was found in the first v2 runs; `scripts/regrade.py` re-graded the stored runs (backups in
`outputs/runs/backup/`): 25 runs changed from incorrect to correct, none the other way. The original 300 keep the
Stanford graders unchanged.

**Known grader strictness (not changed).** The Stanford `extract_posts` reads the order URL from the first line of the
agent's raw reply, as upstream does. Nemotron 3 Super starts its POSTs with blank lines, so its 7 correct orders on the
v2 tasks are graded as missing (35/65 as graded, 42/65 if the blank lines were stripped). Claude Haiku 5.5 posts to the
literal `{api_base}/...` URL, which the Stanford grader also rejects.

**Metrics.** `scripts/metrics.py` keeps one record per run (a retried run appends a new line; the latest non-error attempt
wins) and leaves runs that only hit API errors out of the success rates. Models that have not run every task are kept out
of the cross-model tables and reported in `partial_sr_by_step.csv` / `partial_sr_by_variant.csv`; `coverage.csv` shows
how many tasks and runs each model has. The webapp leaderboard marks such models "Partial" and lists them last.

**Frozen.** The original 300, Step 1 and Step 2 (text, patients and graders; `reworded.csv` regenerates identically),
and patients S9000001–S9000050.

**Runs.** v1 Step 3 run records stay in `outputs/runs/*.jsonl`. `scripts/metrics.py` and `scripts/export_web.py` skip
runs whose task id is not in the current task set, so those records are neither counted nor loaded. The v2 Step 3 tasks
need their own model runs; v1 Step 3 scores do not carry over.

**Models.** `ucla/models.json` adds the models on the team's list: `nemotron-3-super`, `gemini-4-neon`, `fable-5.2`,
`gpt-6.2-sol` and `gpt-6.2-astra`.

**First runs.** One run of the 65 v2 Step 3 tasks each on Claude Haiku 5.5 (41/65), Nemotron 3 Super (35/65, Step 3
only), Llama 3.3 70B (27/65) and Gemma 4 26B (20/65). Runs 2 and 3 wait for OpenRouter credit.

**Verified.** 125/125 UCLA tasks pass gold and perturbation checks; reference runs grade 425/425 correct; pytest passes.

## tasks-v1 (Nov 24, 2026)

391 tasks: the original 300 + Step 1 (30, new patients) + Step 2 (30, reworded) + Step 3 (31, first draft of the team's
new-task list, ids `taskNN_nNN`). Run 3 times each on Gemma 4 26B, Llama 3.3 70B and Claude Haiku 5.5.
