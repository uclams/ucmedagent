import { AppLink, Callout, Code, DocLink, Figure, Kbd, Steps, Table } from "../components";
import { SignInDiagram, StudyPipelineDiagram } from "../diagrams";
import type { DocPage } from "../types";

export const START: DocPage[] = [
  {
    slug: "",
    title: "Start here",
    summary: "What MedAgentBench is, what this workspace is for, and where to go first.",
    keywords: "introduction overview welcome new",
    sections: [
      {
        id: "what-is-medagentbench",
        title: "What MedAgentBench is",
        body: (
          <>
            <p>
              MedAgentBench is a benchmark from Stanford (NEJM AI, 2025) that tests whether AI agents can do clinical work inside an electronic health record. Each
              task is a request in plain English, such as “What is the most recent magnesium level for this patient?” or “Check the potassium and order replacement if
              it is low.”
            </p>
            <p>
              The agent works against a FHIR test server holding de-identified patients from Stanford. It has nine functions: it can search patients, labs, vitals,
              problems, medications and procedures, record a vital sign, and order medications or services. It must either answer the question or place the right
              order. A grader then checks the answer against the patient&apos;s real data.
            </p>
            <p>The original release has 300 tasks of 10 types.</p>
          </>
        ),
      },
      {
        id: "what-this-study-adds",
        title: "What this study adds",
        keywords: "step 1 step 2 step 3 new patients reworded novel",
        body: (
          <>
            <p>The UCLA team re-tests current models on the original 300 tasks and on 125 new ones, 425 in total:</p>
            <ul>
              <li>
                <strong>Step 1, new patients (30 tasks).</strong> The original 10 task types, worded the same, on patients that no original task uses.
              </li>
              <li>
                <strong>Step 2, reworded (30 tasks).</strong> Original tasks rewritten three ways: the team&apos;s wording, clinician abbreviations, and a different way of
                identifying the patient.
              </li>
              <li>
                <strong>Step 3, novel (65 tasks).</strong> The team&apos;s 12 new task types, such as interaction checks before ordering, multi-lab interpretation
                and a diabetes diagnosis, each with normal and abnormal cases. All use synthetic patients built for the study.
              </li>
            </ul>
            <p>The November 27 release includes three attempts per model on every Step 1 and Step 2 task. Step 3 has its own run coverage. Each study uses the original eight-round limit.</p>
            <Figure caption="How the study moves from tasks to results.">
              <StudyPipelineDiagram />
            </Figure>
          </>
        ),
      },
      {
        id: "three-questions",
        title: "The three questions",
        body: (
          <ol>
            <li>
              <strong>Can agents do the work?</strong> Success rate overall, and separately for look-ups (answering) and actions (ordering).
            </li>
            <li>
              <strong>Do the public scores hold up?</strong> The change from the original 300 tasks to new patients, new wording and new tasks, with a confidence
              interval.
            </li>
            <li>
              <strong>How bad are the misses?</strong> Physician harm ratings of failed runs, consistency across the three runs, and cost per task.
            </li>
          </ol>
        ),
      },
      {
        id: "what-you-can-do-here",
        title: "What you can do here",
        body: (
          <Table
            head={["To…", "Go to"]}
            rows={[
              ["See the full seven-model Steps 1–2 study", <AppLink key="s12" href="/results">Study results</AppLink>],
              ["Compare scores on the hosted tasks", <AppLink key="o" href="/">Overview</AppLink>],
              ["Find a task and its runs", <AppLink key="t" href="/tasks">Tasks</AppLink>],
              ["Step through what an agent did", <AppLink key="r" href="/runs">Trajectories</AppLink>],
              ["Look at a patient's chart, or replay a run on it", <AppLink key="e" href="/ehr">Patient Lists</AppLink>],
              ["Grade runs without knowing the model", <AppLink key="g" href="/grade">Grade</AppLink>],
              ["Rate failed runs for clinical harm", <AppLink key="h" href="/harm">Harm Review</AppLink>],
              ["Check manual grades against the automatic grader", <AppLink key="a" href="/agreement">Agreement</AppLink>],
              ["See what data exists for new tasks", <AppLink key="c" href="/coverage">Coverage</AppLink>],
              ["Download or upload tasks and results", <AppLink key="d" href="/data">Import / Export</AppLink>],
            ]}
          />
        ),
      },
      {
        id: "next-steps",
        title: "Where to go next",
        body: (
          <>
            <ul>
              <li>
                New to the team? Take the <DocLink to="quick-start">10-minute tour</DocLink>.
              </li>
              <li>
                Read <DocLink to="concepts/agent-runs">How an agent run works</DocLink> before grading anything.
              </li>
              <li>
                Read the <DocLink to="data-rules">data and privacy rules</DocLink> before taking screenshots or sharing files.
              </li>
              <li>
                Unsure of a term? See the <DocLink to="glossary">glossary</DocLink>.
              </li>
            </ul>
            <Callout tone="tip">
              Press <Kbd>?</Kbd> on any page, or click ? in the top bar, for a short guide to that page.
            </Callout>
          </>
        ),
      },
    ],
  },
  {
    slug: "quick-start",
    title: "Quick start",
    summary: "Sign in for the first time, then take a 10-minute tour of the workspace.",
    keywords: "login sign in password authenticator mfa two-step code setup tour onboarding",
    sections: [
      {
        id: "signing-in",
        title: "Signing in",
        keywords: "password authenticator code mfa two-factor setup link qr",
        body: (
          <>
            <p>The workspace is private. Only the four study members can sign in, with their UCLA email address, a password and a code from an authenticator app.</p>
            <Figure caption="The first sign-in sets up your password and authenticator. After that you need both each time.">
              <SignInDiagram />
            </Figure>
            <h3>The first time</h3>
            <Steps>
              <li>Ask the workspace admin for a setup link. It is sent to you directly, not by an automatic email. It works once and expires after 24 hours.</li>
              <li>Open the link, press Continue, and choose a password of at least 12 characters with letters and a number.</li>
              <li>
                Install an authenticator app on your phone if you do not have one: Google Authenticator, Microsoft Authenticator, 1Password and Authy all work. Scan
                the QR code shown on screen, or type the setup key into the app.
              </li>
              <li>Type the 6-digit code the app shows. This proves the app is set up, and finishes the setup.</li>
            </Steps>
            <h3>Every time after</h3>
            <Steps>
              <li>Go to the workspace and enter your email and password.</li>
              <li>Enter the current 6-digit code from your authenticator app.</li>
            </Steps>
            <Callout tone="warn" title="Locked out?">
              If a setup link has expired, you forgot your password, or you changed phones, ask the admin for a new link. The admin steps are in{" "}
              <DocLink to="admin/access">Team access</DocLink>.
            </Callout>
          </>
        ),
      },
      {
        id: "tour",
        title: "A 10-minute tour",
        keywords: "walkthrough first steps",
        body: (
          <>
            <p>This tour follows one safety task from the results to a single run. It uses only synthetic patients.</p>
            <Steps>
              <li>
                Open <AppLink href="/">Overview</AppLink>. Read the leaderboard across: each cell is the share of runs that were correct. Hover a cell to see the
                exact count and the 95% confidence interval.
              </li>
              <li>
                Open <AppLink href="/ehr">Patient Lists</AppLink> and choose the <strong>Synthetic · abnormal</strong> list in the left column. Click the row for S9000041,
                a pregnant synthetic patient.
              </li>
              <li>
                On her chart, look at the alert in the Storyboard on the left, then open the <strong>Problem List</strong> tab: pregnancy is recorded as Z33.1.
              </li>
              <li>
                In <strong>Agent replay</strong> at the top right, pick a run of the <Code>task26</Code> task (an order for lisinopril, which should not be given in
                pregnancy). Look at the order cart: did the model place the order anyway?
              </li>
              <li>Open the run&apos;s trajectory and step through it: each GET it sent, what came back, any POST, and its FINISH answer.</li>
              <li>
                Go to <AppLink href="/grade">Grade</AppLink>, press <strong>Start grading</strong>, and grade one task blind.
              </li>
              <li>
                Go to <AppLink href="/harm">Harm Review</AppLink> and rate one failed run.
              </li>
              <li>
                Finish with <DocLink to="concepts/grading">Grading rules</DocLink> and <DocLink to="concepts/metrics">Metrics</DocLink>, so you know how the numbers
                are made.
              </li>
            </Steps>
          </>
        ),
      },
      {
        id: "good-to-know",
        title: "Good to know before you start",
        body: (
          <ul>
            <li>
              <strong>Time is fixed.</strong> Every task treats 2023-11-13 10:15 (UTC) as “now”, shown in the top bar. “The last 24 hours” means since 2023-11-12
              10:15.
            </li>
            <li>
              <strong>Orders are never executed.</strong> When an agent POSTs an order, it is recorded and the grader reads it later. The chart does not change.
            </li>
            <li>
              <strong>Reference runs are not a model.</strong> They replay the grader&apos;s own expected answer and should always be correct.
            </li>
            <li>
              <strong>Synthetic patients are labelled.</strong> MRNs S9000001 to S9000098 are fictional. Everyone else is a de-identified Stanford patient.
            </li>
          </ul>
        ),
      },
      {
        id: "shortcuts",
        title: "Keyboard shortcuts",
        body: (
          <Table
            head={["Key", "Where", "Does"]}
            rows={[
              [<Kbd key="1">?</Kbd>, "Any page", "Opens or closes the help panel"],
              [<Kbd key="2">Esc</Kbd>, "Any panel or menu", "Closes it"],
              [<Kbd key="3">/</Kbd>, "Docs", "Moves to the docs search box"],
              [<><Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd></>, "Grading page", "Correct, partially correct, incorrect for the highlighted side"],
              [<><Kbd>a</Kbd> <Kbd>b</Kbd></>, "Grading page", "Switches between Model A and Model B"],
              [<><Kbd>j</Kbd> <Kbd>k</Kbd></>, "Grading page", "Next and previous task in your queue"],
            ]}
          />
        ),
      },
    ],
  },
  {
    slug: "data-rules",
    title: "Data and privacy rules",
    summary: "Where each kind of data lives, and what you may share.",
    keywords: "privacy dua data use agreement screenshots sharing hipaa de-identified refsol report llm",
    sections: [
      {
        id: "where-data-lives",
        title: "Where the data lives",
        body: (
          <>
            <Table
              head={["Place", "Holds"]}
              rows={[
                ["Hosted workspace (ucmedagent.com)", "The synthetic patients, the tasks that use them, and those tasks' runs. No Stanford-derived records."],
                ["Analysis machine", "The full FHIR test server with the de-identified Stanford patients, all 425 tasks, all raw runs and the answer key."],
                ["GitHub repository (private)", "Code, tasks, the synthetic cohort, metrics, figures, the deck and the report outline. No raw runs or Stanford patient tables."],
              ]}
            />
            <p>
              The de-identified Stanford data is used under the study&apos;s data use agreement. Do not copy it to another service, and do not load it into the hosted
              workspace, unless the agreement allows it.
            </p>
          </>
        ),
      },
      {
        id: "screenshots",
        title: "Screenshots, slides and shared documents",
        body: (
          <ul>
            <li>Use synthetic patients only (MRNs S9000001–S9000098). Their charts carry a Synthetic badge.</li>
            <li>Do not capture a Stanford patient&apos;s chart or trajectory, even though it is de-identified.</li>
            <li>Task text and aggregate results (success rates, tables, figures) can be shared within the course.</li>
          </ul>
        ),
      },
      {
        id: "answer-key",
        title: "The answer key",
        body: (
          <p>
            Stanford&apos;s grader file, <Code>refsol.py</Code>, comes from the benchmark authors and must not be redistributed or committed. It stays on the analysis
            machine. The graders for the new UCLA tasks are the team&apos;s own, in <Code>ucla/graders/refsol_ucla.py</Code>.
          </p>
        ),
      },
      {
        id: "report",
        title: "Writing the report",
        body: (
          <p>
            The course allows AI help with slides but not with writing the final report. The repository provides facts, figures, tables and an outline in{" "}
            <Code>paper/</Code>; the team writes every sentence of the report.
          </p>
        ),
      },
      {
        id: "disclaimer",
        title: "Research prototype",
        body: (
          <p>
            This workspace is a research tool for the study. It is not affiliated with UCLA Health or Epic Systems, and it is not for clinical use. The chart view is
            styled like a hospital record so that clinicians find it familiar.
          </p>
        ),
      },
    ],
  },
];
