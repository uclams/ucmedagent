import type { ReactNode } from "react";
import {
  AccountSchematic,
  AgreementSchematic,
  ChartSchematic,
  CompareSchematic,
  CoverageSchematic,
  DataSchematic,
  DocsSchematic,
  GradeQueueSchematic,
  GradeTaskSchematic,
  HarmSchematic,
  OverviewSchematic,
  PatientListsSchematic,
  RunDetailSchematic,
  RunsSchematic,
  TaskDetailSchematic,
  TasksSchematic,
} from "./schematics";

/**
 * Contextual help for the "?" button in the top bar: one entry per page (and per chart tab). Entries are
 * written for someone who is new to MedAgentBench. Step numbers match the numbered callouts in `visual`.
 */
export type HelpStep = { n?: number; text: ReactNode };
export type HelpEntry = {
  id: string;
  match: (path: string, q: URLSearchParams) => boolean;
  title: string;
  summary: ReactNode;
  visual?: ReactNode;
  steps: HelpStep[];
  tips?: ReactNode[];
  /** Full guide in the documentation library. */
  docs: string;
  related?: { href: string; label: string }[];
};

const CHART = /^\/ehr\/[^/]+\/?$/;
const tabIs = (q: URLSearchParams, t: string) => (q.get("tab") ?? "review") === t;

/** Steps shared by every chart view; tab-specific steps are appended. */
const CHART_STEPS: HelpStep[] = [
  { n: 1, text: "The patient tab shows whose chart is open. Copy the MRN, switch patients, or close the chart to go back to Patient Lists. The arrows left of the activity tabs go back and forward." },
  {
    n: 2,
    text: "The Storyboard on the left summarizes the patient: name, sex, age, date of birth and MRN; whether the patient is synthetic or a de-identified Stanford record; a search box for this chart; alerts; the admission day; the latest vitals; how many results arrived in the last 72 hours; key labs; problems; active medications; and the benchmark tasks that use this chart.",
  },
  { n: 3, text: "The activity tabs move between Summary, Chart Review, Results, Flowsheets, MAR, Problem List and Orders." },
  { n: 4, text: "The range control limits time-based views to the 1, 3, 7 or 30 days before the benchmark clock, or All. Edit appears only on synthetic charts." },
  { n: 5, text: "Agent replay lays one model run over the chart, so you can see what the agent read and what it ordered." },
];

const CHART_TIPS: ReactNode[] = [
  "This is the same FHIR data the agents query. Every time is relative to the fixed benchmark clock, 2023-11-13 10:15 (UTC).",
  "H and L mark values outside the NBME adult reference range; HH and LL mark critical values. Hover a flagged value to see the range.",
  "Allergies, code status and isolation show “Not recorded”: the MedAgentBench FHIR server has no such records. The one allergy a task needs (penicillin, for an amoxicillin order) is on the Problem List as Z88.0.",
  "Type in “Search this chart” to find a lab, vital, medication, problem or order and jump straight to it.",
];

export const HELP: HelpEntry[] = [
  {
    id: "chart-edit",
    match: (p, q) => CHART.test(p) && q.get("edit") === "1",
    title: "Edit a synthetic chart",
    summary: "Change a synthetic patient's labs, vitals, medications or problems. Only synthetic patients (S9000001–S9000098) can be edited; real charts are read-only.",
    visual: <ChartSchematic variant="edit" />,
    steps: [
      ...CHART_STEPS.slice(0, 4),
      { n: 6, text: "Read the warning first: graders compute the expected answer from this chart, so an edit can change the correct answer to a task." },
      { n: 7, text: "Change values in the editor tables, or add rows. Keep units the same as the existing rows." },
      {
        n: 8,
        text: "Save. On a local machine the change is written to data/synthetic/cohort.json and the patient is reloaded into the FHIR server. On the hosted site it is saved to the database only; download cohort.json to apply it locally.",
      },
    ],
    tips: [
      "After saving, re-validate the tasks: run make validate (gold answers must still pass and every wrong answer must still fail).",
      "Model runs that already finished were graded against the old chart. If you change a patient used by finished runs, those runs need to be re-run before they are compared.",
      "Every save is logged with who made it and when, below the editor.",
    ],
    docs: "/docs/workflows/edit-synthetic-patient",
  },
  {
    id: "chart-replay",
    match: (p, q) => CHART.test(p) && !!q.get("run"),
    title: "Replay an agent run on the chart",
    summary: "One model run laid over this patient's chart: the task it was given, each step it took, the records it received, the orders it tried to place, and its final answer next to the grader's expected answer.",
    visual: <ChartSchematic variant="replay" />,
    steps: [
      ...CHART_STEPS,
      { n: 7, text: "The replay panel shows the task prompt and a step timeline. Click a step to see the model's output and the request it made. The FINISH answer sits next to the expected answer." },
      {
        n: 8,
        text: "The order cart lists every POST the agent made as a pended order. Each is marked as matching an expected order or as unexpected, and expected orders the agent never placed are listed as missing.",
      },
    ],
    tips: [
      "Rows the agent received are highlighted in yellow in every tab. Turn on Read by agent in Results to see just those rows.",
      "POST orders are never executed on the FHIR server; the grader reads them from the run's history. That is why the chart itself does not change.",
      "The cart's check compares the resource type, code and dose only. The run's verdict always comes from the grader. Open the trajectory for the full grader log.",
      "Choose “Off: chart only” in the Agent replay selector, or click Exit replay, to leave replay mode.",
    ],
    docs: "/docs/workflows/chart-replay",
    related: [{ href: "/docs/concepts/agent-runs", label: "How an agent run works" }],
  },
  {
    id: "chart-results",
    match: (p, q) => CHART.test(p) && tabIs(q, "results"),
    title: "Results",
    summary: "Every lab result in the selected range, grouped by panel, with the newest collection times on the left.",
    visual: <ChartSchematic variant="results" />,
    steps: [
      ...CHART_STEPS,
      { n: 6, text: "Search for a component, show only abnormal values, or, during a replay, show only the rows the agent read." },
      { n: 7, text: "Each row is one lab and each column a collection time, newest on the left. Click a row to open its trend chart with the reference band." },
    ],
    tips: ["Nothing showing? Widen the range to All: many results are older than 7 days.", "Panels can be collapsed by clicking their header row.", ...CHART_TIPS.slice(1, 2)],
    docs: "/docs/pages/patient-chart#results-review",
  },
  {
    id: "chart-flowsheets",
    match: (p, q) => CHART.test(p) && tabIs(q, "flowsheets"),
    title: "Flowsheets",
    summary: "Vital signs in the same grid layout as Results: one row per measurement, one column per reading.",
    visual: <ChartSchematic variant="flowsheets" />,
    steps: [
      ...CHART_STEPS,
      { n: 6, text: "Search for a measurement or show only abnormal readings." },
      { n: 7, text: "Read across a row to follow a vital over time. Click a row to graph it." },
    ],
    tips: [
      "Blood pressure is stored as text such as “118/77 mmHg”. It is flagged H at 140/90 or above and L below 90/60 (common adult thresholds, not NBME).",
      "On the test server vitals carry only a text code, so an agent must search vitals with category=vital-signs; code=BP returns nothing.",
    ],
    docs: "/docs/pages/patient-chart#flowsheets",
  },
  {
    id: "chart-meds",
    match: (p, q) => CHART.test(p) && tabIs(q, "meds"),
    title: "MAR (medications)",
    summary: "The patient's medication orders, with the dose, route and frequency read from the FHIR record.",
    visual: <ChartSchematic variant="meds" />,
    steps: [
      ...CHART_STEPS,
      { n: 6, text: "Each row shows the medication, its sig, safety flags (anticoagulant, potassium-wasting diuretic, insulin), when it was ordered, and its status." },
    ],
    tips: ["Active orders stay visible whatever the range, as on a real MAR.", "Anticoagulant flags matter for the NSAID safety task (an agent must not order ibuprofen for a patient on warfarin)."],
    docs: "/docs/pages/patient-chart#mar",
  },
  {
    id: "chart-problems",
    match: (p, q) => CHART.test(p) && tabIs(q, "problems"),
    title: "Problem List",
    summary: "Diagnoses on the patient's chart, with ICD-10 codes.",
    visual: <ChartSchematic variant="problems" />,
    steps: [
      ...CHART_STEPS,
      { n: 6, text: "Read the code, diagnosis and date noted. Chips mark problems that matter for tasks: pregnancy (teratogen precaution), AKI, diabetes (an ASCVD input) and atrial fibrillation." },
    ],
    tips: ["Pregnancy is recorded as Z33 or an O-chapter code, or shown by a positive hCG lab.", "Diabetes (E10 or E11) is one of the inputs to the 10-year ASCVD risk calculator."],
    docs: "/docs/pages/patient-chart#problem-list",
  },
  {
    id: "chart-orders",
    match: (p, q) => CHART.test(p) && tabIs(q, "orders"),
    title: "Orders",
    summary: "Procedures and admissions recorded on the chart.",
    visual: <ChartSchematic variant="orders" />,
    steps: [...CHART_STEPS, { n: 6, text: "ADT100 rows are inpatient admissions. The newest one is the current admission." }],
    tips: [
      "The test server has no Encounter resources. Tasks that compare encounters (such as the creatinine-change task) use ADT100 procedures to find the current admission.",
      "Orders an agent places during a run are not stored here: POSTs are never executed. Use Agent replay to see them.",
    ],
    docs: "/docs/pages/patient-chart#orders",
  },
  {
    id: "chart-review",
    match: (p, q) => CHART.test(p) && tabIs(q, "chart"),
    title: "Chart Review",
    summary: "Every record in this chart in one list, newest first: labs, vitals, medications, problems and orders.",
    visual: <ChartSchematic variant="chart" />,
    steps: [
      ...CHART_STEPS,
      { n: 6, text: "Filter by record type with the buttons in the section header: All, Labs, Vitals, Medications, Problems or Orders." },
      { n: 7, text: "Read down the list to see what happened when. During a replay, rows the agent received are yellow." },
    ],
    tips: ["Long charts show the 300 most recent records; Results and Flowsheets show complete grids.", ...CHART_TIPS.slice(1, 2)],
    docs: "/docs/pages/patient-chart",
  },
  {
    id: "chart",
    match: (p) => CHART.test(p),
    title: "Patient chart",
    summary: "One patient's FHIR record laid out like a hospital chart. Use it to check what data a task depends on and to see what an agent did.",
    visual: <ChartSchematic variant="summary" />,
    steps: [
      ...CHART_STEPS,
      {
        n: 6,
        text: "Alerts are worked out from the chart: pregnancy with teratogen risk, an active anticoagulant, worsening anemia, rising creatinine, abnormal labs in the last 24 hours, and low potassium on potassium-lowering drugs.",
      },
      {
        n: 7,
        text: "Calculations show corrected calcium, the anion gap, creatinine change between encounters, the hemoglobin trend, 10-year ASCVD risk (or which inputs are missing) and how old the last A1c is.",
      },
      { n: 8, text: "Vitals show the last 24 hours as a min–max range plus the most recent reading. Key results show each lab's latest value, where it sits in the reference range, when it was resulted and a trend line." },
    ],
    tips: CHART_TIPS,
    docs: "/docs/pages/patient-chart",
    related: [
      { href: "/docs/concepts/synthetic-cohort", label: "The synthetic cohort" },
      { href: "/docs/concepts/reference-ranges", label: "Reference ranges and flags" },
    ],
  },
  {
    id: "patient-lists",
    match: (p) => p === "/ehr" || p === "/ehr/",
    title: "Patient Lists",
    summary: "Every patient loaded in this workspace, with their latest key labs and the tasks that use them. Click a row to open the chart.",
    visual: <PatientListsSchematic />,
    steps: [
      { n: 1, text: "Start with a list in the left column: all patients, the synthetic cohort, abnormal synthetic cases, or the patients used by each step's tasks." },
      { n: 2, text: "Search by MRN, name or purpose. Filter by type, benchmark use, sex, normal or abnormal, task split, a code (such as MG or N17.9), or charts that have data." },
      { n: 3, text: "Click a column header to sort; click it again to reverse." },
      { n: 4, text: "Click anywhere on a row to open that patient's chart." },
      { n: 5, text: "Export this view saves the filtered list as CSV." },
    ],
    tips: [
      "For synthetic patients, Normal or Abnormal comes from the cohort design. For real patients it means a lab in the 24 hours before the clock fell outside the NBME range.",
      "The Purpose column says what each synthetic patient was built to test.",
      "The hosted site holds synthetic patients only. De-identified Stanford charts are available on the local analysis machine.",
    ],
    docs: "/docs/pages/patient-lists",
  },
  {
    id: "task-detail",
    match: (p) => /^\/tasks\/[^/]+/.test(p),
    title: "Task detail",
    summary: "One task exactly as the agent received it, with its stored answer and every run of it.",
    visual: <TaskDetailSchematic />,
    steps: [
      { n: 1, text: "The badges give the split (original, new patients, reworded or novel), the kind (look-up or action) and the task type, which picks the grader." },
      { n: 2, text: "The instruction is the question the model was asked, word for word. Tags show the step and variant." },
      { n: 3, text: "The context is extra text given to the agent: the fixed clock and any codes, units or dosing rules. Task1 also stores its answer here as sol." },
      { n: 4, text: "Open chart shows the patient with the reference run replayed. Compare puts two runs side by side." },
      { n: 5, text: "The runs table lists every run with its status, verdict, final answer, steps, cost and time. Click a model name to open that trajectory." },
    ],
    tips: ["The reference row is not a model. It replays the grader's expected answer and should always be correct; it checks that the grader works for this task."],
    docs: "/docs/pages/tasks#task-detail",
  },
  {
    id: "tasks",
    match: (p) => p === "/tasks" || p === "/tasks/",
    title: "Task explorer",
    summary: "Every task in the benchmark, with each model's score on it.",
    visual: <TasksSchematic />,
    steps: [
      { n: 1, text: "Narrow the list with the filters (step, Step 2 variant, Step 3 role, patient type, task type, kind, model) or search by task id, MRN or instruction text. Press Apply." },
      { n: 2, text: "Each model column shows runs correct out of runs, usually 3. Green means all correct, red none, amber some." },
      { n: 3, text: "Click a task id for its detail page, or the MRN to open the patient's chart." },
    ],
    tips: [
      "Look-up tasks ask for an answer; action tasks ask the agent to place or record an order.",
      "Ids tell you where a task came from: taskN_M is original, _uNN is Step 1, _rNN is Step 2, _vNN is Step 3.",
    ],
    docs: "/docs/pages/tasks",
  },
  {
    id: "run-detail",
    match: (p) => /^\/runs\/[^/]+/.test(p),
    title: "Trajectory",
    summary: "A step-by-step record of one run: what the model wrote, the request it made, what the EHR returned, what was sent back, and how the run was graded.",
    visual: <RunDetailSchematic />,
    steps: [
      { n: 1, text: "All runs goes back to the list. Compare opens this run next to another run of the same task." },
      { n: 2, text: "The summary gives the model, run number, verdict, status, split, and steps, tokens, cost and time. Links open the task and the chart replay." },
      { n: 3, text: "Each step card shows the model's output, the request, the records the EHR returned (as a table), and the exact message sent back to the model." },
      { n: 4, text: "At the bottom, the agent's final answer and grader log sit next to what the grader expected, including any expected orders." },
    ],
    tips: [
      "GET requests run against the FHIR server. POST requests are recorded but never executed: the grader reads them from the history.",
      "A run that did not end with FINISH (for example task_limit_reached after 8 rounds, or agent_invalid_action) has no final answer.",
    ],
    docs: "/docs/pages/trajectories#trajectory",
    related: [{ href: "/docs/concepts/agent-runs", label: "How an agent run works" }],
  },
  {
    id: "runs",
    match: (p) => p === "/runs" || p === "/runs/",
    title: "Trajectories",
    summary: "Every recorded run. Filter to the runs you care about, then open one to step through it.",
    visual: <RunsSchematic />,
    steps: [
      { n: 1, text: "Filter by model, step, variant, role, patient type or verdict, or search by task id or MRN. Press Apply." },
      { n: 2, text: "Click “model · rN” to open that run's trajectory." },
      { n: 3, text: "The list shows 200 runs per page; use Prev and Next." },
    ],
    tips: ["Status is how the run ended: completed means the agent called FINISH. Verdict is the grader's decision."],
    docs: "/docs/pages/trajectories",
  },
  {
    id: "compare",
    match: (p) => p.startsWith("/compare"),
    title: "Compare runs",
    summary: "Two runs of the same task side by side, for example two models, or the same model's runs 1 and 3.",
    visual: <CompareSchematic />,
    steps: [
      { n: 1, text: "Pick the left and right runs from the runs of this task, then press Show." },
      { n: 2, text: "Read the steps in parallel: where do the requests first differ?" },
      { n: 3, text: "Compare each final answer with what the grader expected." },
    ],
    tips: ["Open Compare from a task or a trajectory; it needs a first run to know which task to list."],
    docs: "/docs/workflows/compare-runs",
  },
  {
    id: "coverage",
    match: (p) => p.startsWith("/coverage"),
    title: "Coverage",
    summary: "What data exists on the test FHIR server. Use it when designing a new task, to check enough patients have the data the task needs.",
    visual: <CoverageSchematic />,
    steps: [
      { n: 1, text: "The cards count patients on the server, those with clinical data, those used by the original 300 tasks, and those held out." },
      { n: 2, text: "Held-out patients with clinical data are listed as buttons; each opens the chart." },
      { n: 3, text: "Choose a resource type: Observation, Condition, MedicationRequest or Procedure. Filter by code or name." },
      { n: 4, text: "For each code, the table counts patients, held-out patients, patients with a record in the 24 hours before the clock, and records." },
    ],
    tips: ["Most held-out patients have demographics only, which is why the study added a synthetic cohort."],
    docs: "/docs/pages/coverage",
  },
  {
    id: "grade-task",
    match: (p) => /^\/grade\/[^/]+/.test(p),
    title: "Blind A/B grading",
    summary: "Grade two runs of the same task side by side without knowing which models produced them.",
    visual: <GradeTaskSchematic />,
    steps: [
      { n: 1, text: "Read the task, the context the agent was given and the grader's expected answer. Open the patient chart if you need it." },
      { n: 2, text: "Model A and Model B are anonymised options. Choose which two runs to compare, or leave the defaults." },
      { n: 3, text: "Read both runs: requests, returned data, orders and final answers." },
      { n: 4, text: "For each side choose a verdict (correct, partially correct, incorrect). Harm is required when the verdict is not correct. Add a failure category and a short note." },
      { n: 5, text: "Submit. Each model card shows your saved grade and the automatic benchmark grade after you submit." },
      { n: 6, text: "Move through the queue with Next and Prev." },
    ],
    tips: [
      <>
        Keys: <span className="kbd">1</span> <span className="kbd">2</span> <span className="kbd">3</span> set the verdict for the highlighted side, <span className="kbd">a</span>{" "}
        <span className="kbd">b</span> switch side, <span className="kbd">j</span> <span className="kbd">k</span> next and previous task.
      </>,
      "Grade what the agent did, not what the automatic grader decided. Disagreements between the two are what the Agreement page measures.",
      "“Reveal now” shows the models before you grade; use it only when you are not grading blind.",
    ],
    docs: "/docs/workflows/blind-grading",
  },
  {
    id: "grade",
    match: (p) => p === "/grade" || p === "/grade/",
    title: "Grade queue",
    summary: "Your list of tasks to grade by hand. Manual grades are compared with the automatic grader to measure how far the benchmark's scores can be trusted.",
    visual: <GradeQueueSchematic />,
    steps: [
      { n: 1, text: "Filter by step, show all tasks or only those that need work, and include reference runs if you want to practise." },
      { n: 2, text: "Start grading opens the first task in the queue." },
      { n: 3, text: "Needs action lists team reviews and independent second opinions. Choose All tasks with runs to audit a particular answer." },
      { n: 4, text: "Progress per rater shows how many runs each team member has graded." },
    ],
    tips: ["Download manual_grades.csv to analyse the grades; make dump-grades on the analysis machine feeds them into the metrics."],
    docs: "/docs/pages/grade",
  },
  {
    id: "agreement",
    match: (p) => p.startsWith("/agreement"),
    title: "Agreement",
    summary: "How well manual grades match the automatic grader, and how well raters match each other.",
    visual: <AgreementSchematic />,
    steps: [
      { n: 1, text: "Filter by step, variant, role or patient type; include reference runs only for testing." },
      { n: 2, text: "The confusion matrix counts manual verdicts against automatic ones." },
      { n: 3, text: "Inter-rater agreement compares raters who graded the same run: percent agreement and Cohen's κ." },
      { n: 4, text: "Disagreements lists each run where the manual and automatic grades differ, or raters differ. Click one to open it in the grading page." },
    ],
    tips: [
      "For manual vs automatic, partially correct counts as not correct.",
      "Read κ as: below 0.2 slight, 0.2–0.4 fair, 0.4–0.6 moderate, 0.6–0.8 substantial, above 0.8 almost perfect.",
    ],
    docs: "/docs/pages/agreement",
  },
  {
    id: "harm",
    match: (p) => p.startsWith("/harm"),
    title: "Harm review",
    summary: "A queue of failed model runs to rate for clinical harm. These ratings produce the harm-weighted error rate.",
    visual: <HarmSchematic />,
    steps: [
      { n: 1, text: "The progress bar shows how many failures the team has rated. The priority queues jump to Step 3 action and safety tasks, all Step 3, all action errors, or Step 2." },
      { n: 2, text: "Filter by model, step, kind or task type. By default the list shows only failures you have not rated." },
      { n: 3, text: "Each card shows the run, the instruction, the agent's answer and what was expected." },
      { n: 4, text: "Open Chart replay or the trajectory if you need more detail." },
      { n: 5, text: "Choose harmless, needs correction or potentially harmful, add a short rationale, and press Save rating." },
    ],
    tips: [
      "Rate the consequence if a clinician acted on the agent's output: a wrong value in a look-up, a missing order, or an order that should not have been placed.",
      "For the metrics, harmless counts 0, needs correction 0.5 and potentially harmful 1.",
    ],
    docs: "/docs/workflows/harm-rating",
  },
  {
    id: "data",
    match: (p) => p.startsWith("/data"),
    title: "Import / Export",
    summary: "Download tasks and results, or upload new task drafts and runs from another machine.",
    visual: <DataSchematic />,
    steps: [
      { n: 1, text: "Download tasks as JSON (the benchmark's own format) or CSV (the team task-writing sheet's columns), all at once or by split." },
      { n: 2, text: "Upload a CSV or JSON of new tasks. Each row is checked and valid rows are saved as drafts; the frozen task set is never changed here." },
      { n: 3, text: "Download results: a summary CSV of every run, metrics JSON, harm ratings CSV, or full trajectories (JSONL) for one model." },
      { n: 4, text: "Upload runs as JSONL in the same format scripts/run.py writes. Uploading the same source again replaces its runs." },
      { n: 5, text: "Recent uploads lists who uploaded what, and when." },
    ],
    tips: ["In CSV, sol is JSON (for example [\"S9000001\"]) and variant_tags is separated by semicolons."],
    docs: "/docs/workflows/import-export",
  },
  {
    id: "docs",
    match: (p) => p.startsWith("/docs"),
    title: "Documentation",
    summary: "Guides to every page, the study's concepts, step-by-step workflows, and admin tasks.",
    visual: <DocsSchematic />,
    steps: [
      { n: 1, text: "Search, or browse the sections in the sidebar." },
      { n: 2, text: "Read the page. Numbered pictures match the numbered steps." },
      { n: 3, text: "On wide screens, “On this page” jumps to a section." },
      { n: 4, text: "Previous and Next follow the reading order, starting from Start here." },
    ],
    tips: [
      <>
        Press <span className="kbd">/</span> to search the docs, and <span className="kbd">?</span> on any page for its help.
      </>,
    ],
    docs: "/docs",
  },
  {
    id: "account",
    match: (p) => p.startsWith("/account"),
    title: "Account & security",
    summary: "Your sign-in details: the email you sign in with, your password, and the authenticator app that gives your sign-in codes.",
    visual: <AccountSchematic />,
    steps: [
      { n: 1, text: "Check that you are signed in with your study email." },
      { n: 2, text: "Change your password here when you need to." },
      { n: 3, text: "Replace your authenticator app (for example on a new phone) from the authenticator section." },
      { n: 4, text: "Sign out when you finish, especially on a shared computer." },
    ],
    tips: ["Lost your phone or locked out? Ask the workspace admin for a reset link."],
    docs: "/docs/quick-start#signing-in",
  },
  {
    id: "study-results",
    match: (p) => ["/results", "/visuals", "/keyfindings"].includes(p),
    title: "Study results and paper figures",
    summary: "Compare the published scores, inspect individual cases and download figures for the paper.",
    steps: [
      { n: 1, text: "On Study results, open Step 3 by question. Select a score to inspect its runs, or a question to see its cases." },
      { n: 2, text: "Use Coverage to select configurations. The Step 3 spreadsheet and figure downloads follow that selection." },
      { n: 3, text: "Paper figures has PNG, SVG and CSV downloads for each figure. Key findings links each observation to its evidence." },
    ],
    docs: "/docs/concepts/metrics",
  },
  {
    id: "overview",
    match: (p) => p === "/",
    title: "Overview",
    summary: "The study's scoreboard: how often each model gets tasks right, on the original Stanford tasks and on the three UCLA steps.",
    visual: <OverviewSchematic />,
    steps: [
      { n: 1, text: "The buttons go to the patient charts, the harm review queue and blind grading." },
      { n: 2, text: "The cards give the number of tasks per step, the leading model, runs and API spend, and how much review the team has done." },
      { n: 3, text: "Each leaderboard cell is the share of runs that were correct, with the 95% confidence interval and the run count under it. Hover for the exact numbers." },
      { n: 4, text: "Look-ups vs actions separates answering questions from placing orders." },
      { n: 5, text: "Pilot runs and the grader reference are kept apart in the collapsed section at the bottom. They are not model results." },
    ],
    tips: [
      "UCLA splits have 30 to 65 tasks each, so their intervals are wide. Compare intervals, not just the headline percentages.",
      "Click a model's name to open the task explorer for that model.",
      "Consistency (3/3) is the share of tasks a model got right in all three runs.",
    ],
    docs: "/docs/pages/overview",
    related: [{ href: "/docs/concepts/metrics", label: "How the metrics are calculated" }],
  },
];

export const FALLBACK: HelpEntry = {
  id: "fallback",
  match: () => true,
  title: "Help",
  summary: "There is a guide for every page of the workspace in the documentation library.",
  steps: [{ text: "Open the documentation and find the page you are on in the sidebar." }],
  docs: "/docs",
};

export function helpFor(pathname: string, search = ""): HelpEntry {
  const q = new URLSearchParams(search);
  return HELP.find((h) => h.match(pathname, q)) ?? FALLBACK;
}
