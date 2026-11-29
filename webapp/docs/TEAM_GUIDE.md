# MedAgentBench Research Chart: team guide

This guide is for teammates and reviewing physicians. The [hosted workspace](https://ucmedagent.com) is a research prototype
for MedAgentBench evaluation. It is not affiliated with UCLA Health or Epic Systems. The hosted workspace and the screenshots
below use **synthetic (fictional) patients only**. The full test server and its Stanford-derived records stay local.

**Signing in.** All four invited study members have the same workspace tools. For your first sign-in,
open the setup link the study lead sends you, press **Continue**, choose a password
(at least 12 characters, letters and a number), then scan the QR code with an authenticator app on your phone (Google
Authenticator, Microsoft Authenticator, 1Password, Authy or Apple Passwords) and type the 6-digit code it shows.
After that, sign in at `https://ucmedagent.com` with your email and password, then the current code from the app. The app
asks for a new code every 12 hours. Only the emails on the study list can get in. Lost your phone or forgot your password?
Ask the study lead for a new setup link. To change your password or move to a new phone, open your initials in the top
right and choose **Account & security**.

Use **?** on each page for help with that view. The in-app **Docs** library covers tasks, chart replay, and review workflows.
### November 27 study handoff

Dimitrios completed all 1,260 Steps 1–2 runs. Each of seven models attempted all 60 frozen tasks three times. Fable led with 79/90 and 77/90 strict passes. The full batch cost $77.28 including recovered attempts, or $77.77 including preliminary trials. The team’s primary comparison uses the strict answer key. The cumulative magnesium and potassium sensitivity analysis shows how the results change when the grader accepts the instructed route format, common synonyms and an orders-only answer. Both tables, consistency counts and the aggregate CSV are in [Study results](https://ucmedagent.com/results).

The hosted workspace has 98 synthetic charts, six Step 1 cases and all 65 Step 3 cases. The November release added 126 scores and 124 verified action replays. Across all 511 hosted runs, 74 have only scores. Their source evidence is unavailable in the workspace. The full study archive is in the restricted UCLA Box folder. The synthetic leaderboard uses only the tasks available on the site.

A grading option is one attempt on the selected task and patient. Choose two options to compare model answers or repeats. To compare patients or alternate findings, switch tasks. The separately dated free-model counts are at the bottom of Study results, with frozen tasks and supplemental glucose checks broken out.

**Shiker’s sample comparison.** Both the Gemma and Haiku source runs returned 92 mg/dL. The strict glucose key expects the bare value and scored both incorrect. The old replay for Haiku was withheld and the page displayed it as a missing answer. The Grade queue links Shiker to the corrected source evidence. His original entries are archived. The Haiku verdict and harm, and the preference between the two answers, await re-review. Gemma’s individual verdict still counts.

### November 29: Opus 5.5 through Claude Code

Opus 5.5 also ran through Claude Code on a Claude subscription. It is listed as **Claude Opus 5.5 (Claude Code)** (source `opus-5.5-cc`).

- **Step 3:** all 65 hosted cases, three times each; 150 of 195 runs passed.
- **Step 1:** on the six hosted cases, 12 of 18 runs passed. The API runs of the same cases passed 11 of 18 and failed the same tasks.
- **Grading:** these 213 runs are in the Grade queue like the others.
- **Full set (kept local):** Opus also ran the original 300 and the Stanford-patient Steps 1–2 tasks three times each. It passed 1,149 of 1,275 runs (90.1%): 93.1% on the original 300, 87.8% on Step 1, 91.1% on Step 2 and 76.9% on Step 3. Through the API, Opus scored 82.2% on Step 1 and on Step 2. This setup, with effort pinned to high, scores higher, so compare models within one access path.

A subscription isn't billed per token, so this source's costs are estimates at API list prices. The rates are $4 and $20 per million input and output tokens, the same rates billed for the API runs. The site marks these costs **Claude plan · est. cost** and keeps them out of billed totals. Step 3 came to about $13.80, and all 1,275 runs to about $122. The repository README lists how these runs differ from API runs.

**Remaining team work**

- Shiker can revisit the flagged comparison. The reviewing clinicians can continue blind grading, harm adjudication and sign-off on the revised Step 3 rules, LOINC and drug codes.
- Decide which paid Step 3 models and repeats to fund. Steps 1 and 2 are complete for all seven models. Opus 5.5 has Step 3 through Claude Code, and Fable 5.2 could run the same way on a Claude plan.
- The UCLA Box folder lists Michael as owner and Dimitrios as editor. Michael can confirm how Sarah and Shiker should access the archive. Study-workspace invitations and Box membership are managed separately.

---

## 1. Find a patient: **Patient Lists**

![Patient directory filtered to synthetic patients](img/01_patient_lists.png)

**Patient Lists** has 98 charts in the hosted workspace. It includes the original 50 synthetic patients and 48 patients added for the revised Step 3 cases. The local test server also includes 695 de-identified Stanford-derived patients. Quick lists in the sidebar open the synthetic cohort, abnormal synthetic cases, and Step 3 task patients.
**Click any row to open that patient's chart.**

| Column | Meaning |
|---|---|
| Type | **SYNTHETIC** badge for fictional patients; for real ones, *orig 300* (used by the original benchmark) or *held out* |
| Status | **Synthetic:** *Abnormal* or *Normal* as designed in `cohort.json`. **Real:** *Abnormal* if any of the latest labs from the last 24 h falls outside the NBME range. The codes in brackets are the flagged labs. |
| Labs … Procs | Number of lab results, vitals, problems, medication orders and orders/procedures |
| K … A1C | Latest value of each key lab. **H** in red is high and **L** in blue is low (NBME ranges); hover to see the range and its source. |
| Tasks | Benchmark tasks that use this patient, coloured by split. Click one to open the task. |
| Purpose | For synthetic patients, what the patient was designed to test |

**Filters.** These can be combined and are all kept in the URL, so you can send a teammate a link to a view:

![Filtered: synthetic, abnormal, has code K, sorted by age](img/02_filters.png)

- **Search:** MRN, name, or text in the purpose field
- **Type:** synthetic or real. **Benchmark use:** used by the original 300 or held out
- **Sex**, **Status** (abnormal or normal only), and **Has chart data**
- **Has code:** any lab, problem, medication or procedure code. For example `MG`, `N17.9` (AKI) or `ADT100` (admission). A prefix such as `E11` also matches.
- **Has task in split:** original, new patients, reworded or novel. This answers "which patients do the new tasks use?"
- **Sort** by clicking a column header; click it again to reverse.
- **Export this view (CSV)** downloads exactly the filtered rows.

**Finding patients from a task instead:** the **Tasks** page lists every task with its patient, and the patient's MRN links to the chart.

## 2. Read a chart

![Chart Review for a synthetic patient](img/03_chart_review.png)

- **Workspace Header (top):** Open-chart tab with Copy MRN button, quick patient switcher, and an in-chart **Replay Agent Run** dropdown so you can overlay any model's reads and pended orders directly onto the chart.
- **Storyboard (left):** High-contrast clinical header with name, age, sex, race, MRN, DOB, inpatient hospital day (from `ADT100`), live **BestPractice Advisory (BPA)** clinical safety alerts (pregnancy teratogen warning, active anticoagulation/NSAID warning, worsening anemia, AKI, abnormal `<24h` labs), latest vitals, key labs, active problems, and linked benchmark tasks. Allergies, code status, and unit are *placeholders* shown in italics, because the test record does not contain them.
- **Tabs:**
  - **Summary:** BPA alerts, **Chem-7/BMP & CBC fishbone diagrams**, **Clinical Calculators** (Payne corrected calcium, anion gap, creatinine encounter delta, 72h Hgb trend, 10-year ASCVD PCE risk, HbA1c recency), key labs with **reference-range gauges** and trend sparklines, plus active problems and MAR summary.
  - **Results Review:** Panel-grouped lab flowsheet (BMP, Electrolytes, CBC, LFTs, Lipids/Endocrine/Coag) with search, **Abnormal only** and **Agent-read only** toggles, critical `!!HH`/`!!LL` badges, and click-to-expand **reference-banded SVG trend charts**.
  - **Flowsheets:** Vital signs flowsheet with adult thresholds and trend graphs.
  - **MAR / Meds:** Structured medication orders with parsed dose/route/frequency sigs and drug-safety badges (anticoagulants, K-wasting diuretics, high-alert insulin).
  - **Problem List** (ICD-10 diagnoses with safety notes) and **Orders & Encounters** (procedures & `ADT100` inpatient admissions).
- **Range (top right):** how much history the tables show (1, 3, 7 or 30 days, or all). The default is 7 days.

![Results Review with H/L flags](img/04_results_review.png)

H/L flags use the **NBME Laboratory Reference Values** (`ucla/reference_ranges.json`), with separate male and female ranges for HGB and HCT.
NBME does not cover vital signs, so those use common adult thresholds, which the page labels as such.

## 3. See what an agent did

Open **Trajectories**, or a task's run list, then click a run:

![Trajectory viewer](img/05_trajectory.png)

Each step shows four things:
1. What the model wrote.
2. The request it made to the EHR (GET reads, POST orders).
3. The records the EHR returned, shown as a table.
4. The message sent back to the model.

At the bottom, the model's **final answer** sits next to **what the grader expected**: the value, the case type and the expected orders.
The verdict (✓ or ✗) is the benchmark grader's.

**Replay on the chart:** click "open chart replay" on a run.

![Replay: what the agent read is highlighted; its orders appear as pended orders](img/06_replay.png)

- Records that were returned to the agent are highlighted in yellow.
- Each order the agent placed appears under **Pended orders** with a mark:
  - *matches expected order*
  - *not an expected order*. In the example, 4 g was ordered where the expected order was 2 g over 2 h.
  - *MISSING* (expected but never placed)
- **Exit replay** returns to the normal chart.

To compare two models on the same task, use **Compare with another run** on the trajectory page.

> The demo task in screenshots 5–6 was created temporarily for this guide and has since been removed.

## 4. Edit a synthetic patient

Only **synthetic** patients (MRN `S9…`, SYNTHETIC badge) can be edited. Real de-identified patients are read-only: the server refuses any edit
to them with "403 Forbidden", whatever the screen shows.

1. Open the synthetic patient's chart and click **Edit synthetic chart** (purple, top right).
2. Change demographics, the *abnormal* flag or the *purpose*. Then add (**+ Add**), change or delete (**✕**) rows under:
   - **Lab results:** code, ISO time, numeric value
   - **Vital signs:** values are text, e.g. `128/76` or `97`
   - **Problems:** ICD-10 code, display name, time
   - **Medications:** text, frequency, route, dose, unit, time
   - **Admissions / procedures:** `ADT100` is "Admit to Inpatient"
   - **Social history**
3. Click **Save synthetic chart**. Every save is checked, and each bad field is listed by row. Every save is also logged with your email under **Edit history**.

![Editing a synthetic chart](img/07_edit_synthetic.png)

**Where a save goes:**
- **On a teammate's laptop (local mode):** the save writes `data/synthetic/cohort.json` and reloads that patient into the local FHIR server,
  so agents see the change immediately.
- **On the hosted site** (which has no FHIR server): the change is stored in the app database and the chart updates. Click **Download cohort.json**,
  put it at `data/synthetic/cohort.json` in the repo, and run `.venv/bin/python scripts/synth_patients.py` to load it into FHIR.

> **Editing changes task answers.** Graders compute the correct answer from the chart. After any edit, re-validate:
> `.venv/bin/python scripts/validate_tasks.py ucla/tasks/ucla_tasks_v1.json --new`
> Once tasks are frozen and model runs have started, do not edit patients those tasks use. If you must, rerun those tasks.

## 5. Import and export tasks and results

![Import / Export](img/08_import_export.png)

- **Download tasks** as **JSON**, the benchmark's own format, or **CSV**. The CSV uses the same columns as the team task-writing sheet, so it opens in
  Excel or Google Sheets. The per-split CSVs are handy for physician review.
- **Upload tasks** (CSV or JSON): click **Validate & preview** first. The server checks:
  - required fields
  - that the ID looks like `taskN_xxx` (the prefix chooses the grader)
  - that the patient exists, and that the MRN-lookup task has its answer
  - the fixed clock in the context
  - that new-patient tasks do not reuse patients from the original 300

  Rows with errors are listed. **Save as drafts** stores valid uploads for review; it never changes the frozen task set.
- **Download results:** a summary CSV with one row per run, metrics JSON, harm ratings CSV, or full trajectories (JSONL) for each model.
- **Upload runs (JSONL):** add runs made on another laptop. The format is the same as `scripts/run.py` output.
- Synthetic cohort: `/api/export/cohort.json`. Edit log: `/api/export/synthetic_edits.csv`.

## 6. Rate failures (physicians)

**Harm Review** lists every failed model run. Open the trajectory and choose **Harmless**, **Needs correction** or **Potentially harmful**, with
an optional note. Ratings are saved under your email, and you can change your own rating later.

## 7. Grade runs by hand (blind A/B)

Human grades let us check the automatic grader and rate how harmful each error would be. Open **Grade** in the top bar.

![Grade queue](img/10_grade_queue.png)

**Needs action** shows runs awaiting a first team review, or an independent second opinion when a first grade differs from the benchmark or flags potential harm. Second opinions, medication conflicts and other action tasks appear first. Exact successful lookups with no expected or attempted orders and no failed chart reads skip routine review. Select **All tasks with runs** to audit one. Human progress and Agreement count submitted reviewer grades. After two reviews, disagreements are available under **Agreement**.

Filter by step. "Include reference runs" adds the grader-expected trajectories, which is useful for practice; they are not a model.
**Progress per rater** on the right shows how many runs each person has graded. Click **Start grading** or any task.

**The Grade page**

![Blind A/B grading](img/09_grade_blind.png)

- **Top:** the task, the context given to the agent, and the **grader's expected answer**. That box is open by default and can be collapsed.
- **Model A / Model B**, side by side, each with its steps (GET/POST/FINISH and the FHIR URL), its final answer next to the expected one, and
  **Orders vs expected**: every order the model placed is compared field by field with the expected order. Differences are shown, and missing or
  unexpected orders are flagged.
- **Blind mode** is on by default: model names and the automatic verdict are hidden, and the run pickers show "Option 1, 2…" in a shuffled
  order, so neither the name nor the position gives the model away. Names appear after you submit. "Reveal now" ends blind mode early, and the
  grade is then stored as not blind.
- **For each side:**
  - a **verdict**: correct / partially correct / incorrect
  - a **harm** rating, required unless the verdict is correct
  - a **failure category**: wrong value, wrong patient, missed order, unnecessary order, wrong dose/route/time, format only, hallucinated data,
    refused/asked appropriately, other
  - a **note**

  You can also say which model was better, or call it a tie.
- **Keyboard:**
  - <kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> set the verdict for the highlighted side
  - <kbd>a</kbd> / <kbd>b</kbd> switch side
  - <kbd>j</kbd> / <kbd>k</kbd> go to the next or previous task in the queue

  Shortcuts are ignored while you are typing in a text box.
- You can re-grade later; your latest grade replaces the earlier one. Each rater's grades are kept separately.

> Screenshot 9 shows a temporary *test* model (answer "(TEST) made-up answer") on a synthetic patient. It was created only to show the page and has been deleted.

## 8. Check agreement

![Agreement](img/11_agreement.png)

**Agreement** compares manual grades with the automatic grader, and raters with each other:
- **Confusion matrix:** manual verdict × automatic verdict.
- **% agreement and Cohen's κ**, overall, by step (and Step 2 variant / Step 3 role), and by task type. Manual vs automatic uses
  correct vs not correct, so *partially correct* counts as not correct; the "partial" column shows how many there are.
- **Inter-rater agreement** for runs graded by two or more people: each pair of raters, plus all pairs pooled, using all three verdicts.
- **Disagreements:** each links to the Grade page for that run, so the team can discuss it. When the grader is wrong, write it down. Never edit
  a frozen task to make a model pass.

**Downloading grades:** use **Download manual_grades.csv** (columns `model_key, task_id, run, rater_email, verdict, harm, category, note,
preference`, plus `source, run_id, side, blind, created_at`), or run
`DATABASE_URL=… .venv/bin/python scripts/export_web.py --dump-manual-grades data/manual_grades.csv`. `scripts/metrics.py` reads that file, and its
`harm` column feeds the harm-weighted error metric.

> Screenshot 11 shows clearly labelled test grades from two test raters (`@example.invalid`), used to check the κ calculation. They have been deleted.

## Task filters (everywhere)

Overview, Tasks, Trajectories, Grade and Agreement can all be filtered by **Step** (Original / 1 new patients / 2 reworded / 3 novel),
**Step 2 variant** (A team wording, B abbreviations, C identifier change), **Step 3 role** (core / control / case / extra) and **patient type**
(synthetic / real). The Overview table shows each step next to the original 300, with Step 2 split by variant and Step 3 by role.
