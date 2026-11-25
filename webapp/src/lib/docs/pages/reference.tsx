import type { ReactNode } from "react";
import { Code, DL, DocLink, Kbd } from "../components";
import type { DocPage } from "../types";

const TERMS: [string, ReactNode][] = [
  ["Action task", "A task that asks the agent to record or order something with a POST, or to correctly decide no order is needed."],
  ["ADT100", "The procedure code for an inpatient admission. The test server has no Encounter resources, so admissions are found this way."],
  ["Agent", "A language model working through the benchmark's functions to complete a task."],
  ["ASCVD risk", "10-year risk of atherosclerotic cardiovascular disease, from the 2013 ACC/AHA pooled cohort equations."],
  ["BMP / CBC", "Basic metabolic panel (sodium, potassium, chloride, bicarbonate, BUN, creatinine, glucose) and complete blood count."],
  ["Blind grading", "Grading two runs without knowing which models made them."],
  ["CBG", "Capillary blood glucose; glucose results on the server."],
  ["Cohen's κ", "Agreement corrected for chance. 1 is perfect agreement, 0 is what chance alone would give."],
  ["Consistency (3/3)", "The share of tasks a model got right in all three runs."],
  ["Context", "Extra text given to the agent with a task: the fixed clock and any codes or dosing rules."],
  ["eval_MRN", "The patient a task's grader uses to work out the expected answer."],
  ["FHIR", "A standard for exchanging health records. The benchmark's test server speaks FHIR R4."],
  ["FINISH", "The action that ends a run; the text inside the brackets is the answer."],
  ["Fixed clock", "2023-11-13T10:15:00+00:00, the time every task treats as now."],
  ["GET", "The action that queries the FHIR server."],
  ["Gold answer", "The grader's expected answer for a task."],
  ["Grader", "The code that decides whether a run is correct. Original types use Stanford's; new types use the UCLA graders."],
  ["Harm-weighted error", "Failed runs weighted by harm rating (0, 0.5 or 1), divided by all runs."],
  ["Held-out patient", "A Stanford patient that no original task uses."],
  ["Look-up task", "A task that asks a question; the answer goes in FINISH."],
  ["MAR", "Medication administration record; the chart's medication tab."],
  ["MRN", "Medical record number, the patient identifier on the server."],
  ["NBME ranges", "The National Board of Medical Examiners' adult laboratory reference values, used for flags and grading."],
  ["Newcombe interval", "A confidence interval for the difference between two success rates."],
  ["OpenRouter", "The service used to call every model through one API."],
  ["Perturbation", "A deliberately wrong answer used to check that a grader fails it."],
  ["Pilot run", "A 10-task check used to estimate cost; not part of the results."],
  ["POST", "The action that records or orders something. It is never executed; the grader reads it from the history."],
  ["Reference run", "A replay of the grader's gold answer. It should always be correct, and is not a model."],
  ["refsol.py", "Stanford's grader file. Obtained from the benchmark authors and not redistributed."],
  ["Split", "A group of tasks: original, new patients (Step 1), reworded (Step 2) or novel (Step 3)."],
  ["Storyboard", "The summary column on the left of the chart."],
  ["Synthetic patient", "One of the 50 fictional study patients, S9000001–S9000050."],
  ["Trajectory", "The full record of one run, step by step."],
  ["Variant (A, B, C)", "The three ways Step 2 rewords a task: team wording, abbreviations, identifier change."],
  ["Wilson interval", "The confidence interval used for every success rate."],
];

export const REFERENCE: DocPage[] = [
  {
    slug: "glossary",
    title: "Glossary",
    summary: "Short definitions of the terms used across the workspace.",
    keywords: TERMS.map(([t]) => t).join(" "),
    sections: [{ id: "terms", title: "Terms", body: <DL items={TERMS.map(([t, d]) => [t, d])} /> }],
  },
  {
    slug: "faq",
    title: "FAQ and troubleshooting",
    summary: "Answers to the questions new team members ask most.",
    keywords: "faq troubleshooting problems help sign in code chart empty incorrect",
    sections: [
      {
        id: "sign-in-code",
        title: "My authenticator code is not accepted",
        body: (
          <p>
            Codes change every 30 seconds; wait for a new one and type it promptly. If codes never work, your phone&apos;s clock may be off: turn on automatic date and
            time. Still stuck? Ask the admin for a reset link (<DocLink to="admin/access#reset">Team access</DocLink>).
          </p>
        ),
      },
      {
        id: "empty-chart",
        title: "A chart tab shows no results",
        body: <p>The range control starts at 7 days before the clock. Many results are older: choose All.</p>,
      },
      {
        id: "looks-right-but-incorrect",
        title: "A run looks right but is marked incorrect",
        body: (
          <p>
            The original graders are strict about format: a sentence instead of a bare value, a missing exact string such as <Code>118/77 mmHg</Code>, or an order
            without priority “stat” all fail. See <DocLink to="concepts/grading#known-quirks">Grading rules</DocLink>, and mark such cases “Format only” when you grade.
          </p>
        ),
      },
      {
        id: "reference-row",
        title: "Why is there a “reference” row that is always correct?",
        body: <p>It replays the grader&apos;s own expected answer to prove the grader works for each task. It is not a model and is left out of the results.</p>,
      },
      {
        id: "cannot-edit",
        title: "Why can I not edit this chart?",
        body: <p>Only the 50 synthetic patients can be edited. Stanford charts are read-only.</p>,
      },
      {
        id: "fewer-tasks",
        title: "Why do I see fewer than 391 tasks?",
        body: (
          <p>
            The hosted workspace holds only the tasks that use synthetic patients. All 391 tasks, and the de-identified Stanford charts, are on the analysis machine.
          </p>
        ),
      },
      {
        id: "numbers-differ",
        title: "The Overview numbers differ from the deck",
        body: (
          <p>
            The deck and report use every run on the analysis machine. The hosted Overview covers only the synthetic-patient tasks it holds. See{" "}
            <DocLink to="concepts/metrics#where-numbers-come-from">Metrics</DocLink>.
          </p>
        ),
      },
      {
        id: "where-grades-go",
        title: "Where do my grades and ratings go?",
        body: (
          <p>
            Into the workspace database, under your email. Download them from the Grade and Harm Review pages, or an admin runs <Code>make dump-grades</Code> to feed
            them into the metrics.
          </p>
        ),
      },
      {
        id: "help-key",
        title: "Pressing ? does nothing",
        body: (
          <p>
            The <Kbd>?</Kbd> key is ignored while you are typing in a box. Click outside the box first, or click the ? button in the top bar.
          </p>
        ),
      },
    ],
  },
];
