import type { ReactNode } from "react";
import { HELP } from "@/components/help/registry";
import { Callout, DL, DocLink, Figure, Table } from "../components";
import s from "../docs.module.css";
import type { DocPage, DocSection } from "../types";

/**
 * Page guides. The numbered parts of each page come from the help-panel entries (src/components/help/registry.tsx),
 * so the "?" panel and the docs always describe a page the same way.
 */
function entry(id: string) {
  const e = HELP.find((h) => h.id === id);
  if (!e) throw new Error(`no help entry ${id}`);
  return e;
}

function Parts({ id, from = 0 }: { id: string; from?: number }) {
  const e = entry(id);
  const steps = e.steps.filter((st) => !st.n || st.n >= from);
  return (
    <>
      {e.visual && <Figure caption="Numbers match the list below.">{e.visual}</Figure>}
      <ol className="!list-none !pl-0 space-y-2.5">
        {steps.map((st, i) => (
          <li key={i} className={s.helpStep}>
            {st.n ? <span className={s.helpNum}>{st.n}</span> : <span className={s.helpDot} aria-hidden />}
            <span className="min-w-0">{st.text}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function Tips({ id, extra = [] }: { id: string; extra?: ReactNode[] }) {
  const tips = [...(entry(id).tips ?? []), ...extra];
  if (!tips.length) return null;
  return (
    <ul>
      {tips.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

/** Standard three sections for a page: what it is for, its parts, good to know. */
function pageSections(id: string, opts: { purpose?: ReactNode; extraTips?: ReactNode[] } = {}): DocSection[] {
  const e = entry(id);
  return [
    { id: "what-it-is-for", title: "What it is for", body: <p>{opts.purpose ?? e.summary}</p> },
    { id: "parts-of-the-page", title: "Parts of the page", body: <Parts id={id} /> },
    { id: "good-to-know", title: "Good to know", body: <Tips id={id} extra={opts.extraTips} /> },
  ];
}

export const GUIDES: DocPage[] = [
  {
    slug: "pages/overview",
    title: "Overview",
    summary: "The leaderboard: success rates by model and split, look-ups versus actions, and review progress.",
    keywords: "leaderboard results scores success rate models",
    sections: [
      ...pageSections("overview"),
      {
        id: "leaderboard-columns",
        title: "Leaderboard columns",
        body: (
          <Table
            head={["Column", "Shows"]}
            rows={[
              ["Overall", "All runs of every task"],
              ["Original 300", "The original Stanford tasks"],
              ["All UCLA", "The 125 new tasks together"],
              ["Step 1", "New patients"],
              ["Step 2, then 2A · 2B · 2C", "Reworded tasks, then each variant: team wording, abbreviations, identifier change"],
              ["Step 3, then core · ctrl · case · extra", "Novel tasks, then each role: headline case, control, further team test cases, extra"],
              ["3/3 Consist.", "Share of tasks correct in all three runs"],
              ["$/task, s/task", "Mean cost and mean time per run"],
            ]}
          />
        ),
      },
      {
        id: "hosted-vs-local",
        title: "Hosted workspace and analysis machine",
        body: (
          <p>
            The hosted workspace holds synthetic-patient tasks only, so its leaderboard covers those tasks. The numbers in the deck and report come from all runs on
            the analysis machine (see <DocLink to="concepts/metrics#where-numbers-come-from">Metrics</DocLink>).
          </p>
        ),
      },
    ],
  },
  {
    slug: "pages/tasks",
    title: "Tasks",
    summary: "The task explorer and each task's detail page.",
    keywords: "task explorer task detail filters instruction context sol runs",
    sections: [
      { id: "task-explorer", title: "Task explorer", body: <><p>{entry("tasks").summary}</p><Parts id="tasks" /><Tips id="tasks" /></> },
      {
        id: "filter-recipes",
        title: "Useful filters",
        body: (
          <Table
            head={["To find", "Set"]}
            rows={[
              ["Step 3 safety and ordering tasks", "Step: Step 3 · novel; Kind: Action"],
              ["Abbreviated rewordings", "Step 2 variant: B · abbreviations"],
              ["Tasks on synthetic patients", "Patient: Synthetic"],
              ["Every magnesium task", "Search: magnesium"],
              ["One model's misses", "Model: that model, then read the red cells"],
            ]}
          />
        ),
      },
      { id: "task-detail", title: "Task detail", body: <><p>{entry("task-detail").summary}</p><Parts id="task-detail" /><Tips id="task-detail" /></> },
    ],
  },
  {
    slug: "pages/trajectories",
    title: "Trajectories",
    summary: "The list of runs, one run step by step, and two runs side by side.",
    keywords: "runs trajectory steps compare model output request response",
    sections: [
      { id: "run-list", title: "The list of runs", body: <><p>{entry("runs").summary}</p><Parts id="runs" /><Tips id="runs" /></> },
      { id: "trajectory", title: "One run (Trajectory)", body: <><p>{entry("run-detail").summary}</p><Parts id="run-detail" /><Tips id="run-detail" /></> },
      {
        id: "step-card",
        title: "Reading a step card",
        body: (
          <DL
            items={[
              ["Model output", "Exactly what the model wrote that round."],
              ["Request", "The URL the harness used. For GET it is the model's URL plus &_format=json."],
              ["EHR returned", "The records in the response, as a table with flags. Long responses show the first rows."],
              ["Order payload", "The JSON body of a POST, formatted."],
              ["Message sent back", "The full text the model saw next, including the server response."],
              ["Red badges", "FHIR error (the request failed), invalid JSON (the POST body did not parse), model error (the API failed)."],
            ]}
          />
        ),
      },
      { id: "compare", title: "Two runs side by side", body: <><p>{entry("compare").summary}</p><Parts id="compare" /><Tips id="compare" /></> },
    ],
  },
  {
    slug: "pages/patient-lists",
    title: "Patient Lists",
    summary: "Find a patient by type, status, task or code, and open their chart.",
    keywords: "patients search filter synthetic abnormal mrn list directory export",
    sections: [
      ...pageSections("patient-lists"),
      {
        id: "columns",
        title: "Columns",
        body: (
          <Table
            head={["Column", "Shows"]}
            rows={[
              ["MRN, Name, Age/Sex, Race", "Who the patient is (age as of the benchmark clock)"],
              ["Type", "Synthetic, or for Stanford patients whether original tasks use them"],
              ["Status", "Normal or abnormal (see Good to know)"],
              ["Labs, Vitals, Probs, Meds, Procs", "How many records of each kind the chart has"],
              ["K, NA, CR, MG, GLU, HGB, ALT, A1C", "The latest value of each, with H/L flags. Hover for the result time."],
              ["Tasks", "Up to four tasks that use the patient"],
              ["Purpose", "For synthetic patients, what the patient was built to test"],
            ]}
          />
        ),
      },
    ],
  },
  {
    slug: "pages/patient-chart",
    title: "Patient chart",
    summary: "The chart view: workspace bar, Storyboard, activity tabs, agent replay and synthetic chart editing.",
    keywords: "chart ehr storyboard summary results review flowsheets mar problem list orders replay edit",
    sections: [
      {
        id: "what-it-is-for",
        title: "What it is for",
        body: (
          <p>
            {entry("chart").summary} It shows the same FHIR data the agents query, so you can check what a task depends on and what a model saw.
          </p>
        ),
      },
      { id: "layout", title: "Layout and Summary tab", body: <Parts id="chart" /> },
      { id: "good-to-know", title: "Good to know", body: <Tips id="chart" /> },
      { id: "chart-review", title: "Chart Review", body: <><p>{entry("chart-review").summary}</p><Parts id="chart-review" from={6} /><Tips id="chart-review" /></> },
      { id: "results-review", title: "Results", body: <><p>{entry("chart-results").summary}</p><Parts id="chart-results" from={6} /><Tips id="chart-results" /></> },
      { id: "flowsheets", title: "Flowsheets", body: <><p>{entry("chart-flowsheets").summary}</p><Parts id="chart-flowsheets" from={6} /><Tips id="chart-flowsheets" /></> },
      { id: "mar", title: "MAR", body: <><p>{entry("chart-meds").summary}</p><Parts id="chart-meds" from={6} /><Tips id="chart-meds" /></> },
      { id: "problem-list", title: "Problem List", body: <><p>{entry("chart-problems").summary}</p><Parts id="chart-problems" from={6} /><Tips id="chart-problems" /></> },
      { id: "orders", title: "Orders", body: <><p>{entry("chart-orders").summary}</p><Parts id="chart-orders" from={6} /><Tips id="chart-orders" /></> },
      {
        id: "replay",
        title: "Agent replay",
        body: (
          <>
            <p>{entry("chart-replay").summary}</p>
            <Parts id="chart-replay" from={5} />
            <p>
              Step-by-step instructions are in <DocLink to="workflows/chart-replay">Replay a run on the chart</DocLink>.
            </p>
          </>
        ),
      },
      {
        id: "editing",
        title: "Editing a synthetic chart",
        body: (
          <>
            <p>{entry("chart-edit").summary}</p>
            <Parts id="chart-edit" from={6} />
            <p>
              Read <DocLink to="workflows/edit-synthetic-patient">Edit a synthetic patient</DocLink> before saving changes.
            </p>
          </>
        ),
      },
    ],
  },
  {
    slug: "pages/coverage",
    title: "Coverage",
    summary: "What data exists on the test server, for designing new tasks.",
    keywords: "coverage codes data inventory held out task design",
    sections: [
      ...pageSections("coverage"),
      {
        id: "designing-a-task",
        title: "Checking data for a new task",
        body: (
          <ol>
            <li>Pick the resource the task needs, such as Observation for a lab.</li>
            <li>Filter for the code, such as MG.</li>
            <li>Check “Pts within 24h” if the task asks about the last 24 hours, and “Held-out pts” if it must use patients the original tasks do not.</li>
            <li>
              Too few patients? Plan a synthetic case instead; see <DocLink to="concepts/synthetic-cohort">The synthetic cohort</DocLink>.
            </li>
          </ol>
        ),
      },
    ],
  },
  {
    slug: "pages/grade",
    title: "Grade",
    summary: "The grading queue and the blind A/B grading page.",
    keywords: "grade queue blind a/b manual grades verdict harm preference",
    sections: [
      { id: "queue", title: "The queue", body: <><p>{entry("grade").summary}</p><Parts id="grade" /><Tips id="grade" /></> },
      { id: "grading-page", title: "The grading page", body: <><p>{entry("grade-task").summary}</p><Parts id="grade-task" /><Tips id="grade-task" /></> },
      {
        id: "how-to-grade",
        title: "How to grade well",
        body: (
          <p>
            The rubric for verdicts, harm and failure categories is in <DocLink to="workflows/blind-grading">Blind A/B grading</DocLink>.
          </p>
        ),
      },
    ],
  },
  {
    slug: "pages/agreement",
    title: "Agreement",
    summary: "Manual grades against the automatic grader, and rater against rater.",
    keywords: "agreement kappa confusion matrix inter-rater disagreements",
    sections: [
      ...pageSections("agreement"),
      {
        id: "using-disagreements",
        title: "What to do with disagreements",
        body: (
          <ul>
            <li>
              <strong>Auto correct, manual incorrect:</strong> the grader missed a problem. Note what it missed; this is a finding about the benchmark.
            </li>
            <li>
              <strong>Auto incorrect, manual correct:</strong> often a format issue, such as a sentence instead of a bare value. Choose the “Format only” category
              when grading.
            </li>
            <li>
              <strong>Raters differ:</strong> discuss the case and agree a rule, then regrade if needed.
            </li>
          </ul>
        ),
      },
    ],
  },
  {
    slug: "pages/harm-review",
    title: "Harm Review",
    summary: "The queue of failed runs to rate for clinical harm.",
    keywords: "harm review failures rating harmless needs correction potentially harmful queue",
    sections: [
      ...pageSections("harm"),
      {
        id: "rubric",
        title: "How to rate",
        body: (
          <p>
            See <DocLink to="workflows/harm-rating">Rate failures for harm</DocLink> for the rating definitions and examples.
          </p>
        ),
      },
    ],
  },
  {
    slug: "pages/import-export",
    title: "Import / Export",
    summary: "Download tasks and results; upload task drafts and runs.",
    keywords: "import export download upload csv json jsonl tasks results drafts",
    sections: [
      ...pageSections("data"),
      {
        id: "formats",
        title: "File formats",
        body: (
          <p>
            Column lists for every file are in <DocLink to="workflows/import-export">Import and export files</DocLink>.
          </p>
        ),
      },
    ],
  },
  {
    slug: "pages/account",
    title: "Account and security",
    summary: "Your sign-in email, password and authenticator app.",
    keywords: "account security password authenticator sign out mfa",
    sections: [
      ...pageSections("account"),
      {
        id: "help",
        title: "If you are locked out",
        body: (
          <Callout>
            Ask the admin for a new setup link: it lets you set a new password and a new authenticator. See <DocLink to="admin/access">Team access</DocLink>.
          </Callout>
        ),
      },
    ],
  },
];
