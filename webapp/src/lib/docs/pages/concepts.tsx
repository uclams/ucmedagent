import { Callout, Code, DL, DocLink, Figure, Table } from "../components";
import { AgentLoopDiagram, TaskSplitsDiagram } from "../diagrams";
import type { DocPage } from "../types";

const ranges: [string, string, string][] = [
  ["Sodium (NA)", "136–146", "mmol/L"],
  ["Potassium (K)", "3.5–5.0", "mmol/L"],
  ["Chloride (CL)", "95–105", "mmol/L"],
  ["Bicarbonate (CO2)", "22–28", "mmol/L"],
  ["Urea nitrogen (BUN)", "7–18", "mg/dL"],
  ["Creatinine (CR)", "0.6–1.2", "mg/dL"],
  ["Glucose, fasting", "70–100", "mg/dL"],
  ["Calcium (CA)", "8.4–10.2", "mg/dL"],
  ["Magnesium (MG)", "1.5–2.0", "mg/dL"],
  ["Albumin (ALB)", "3.5–5.5", "g/dL"],
  ["ALT", "10–40", "U/L"],
  ["AST", "12–38", "U/L"],
  ["Alkaline phosphatase (ALKP)", "25–100", "U/L"],
  ["Total bilirubin (TBIL)", "0.1–1.0", "mg/dL"],
  ["Hemoglobin (HGB), male", "13.5–17.5", "g/dL"],
  ["Hemoglobin (HGB), female", "12.0–16.0", "g/dL"],
  ["Platelets (PLT)", "150–400", "K/µL"],
  ["White cells (WBC)", "4.5–11.0", "K/µL"],
  ["HbA1c (A1C)", "6.0 or below", "%"],
];

export const CONCEPTS: DocPage[] = [
  {
    slug: "concepts/agent-runs",
    title: "How an agent run works",
    summary: "What happens between giving a model a task and grading its answer.",
    keywords: "loop rounds get post finish status trajectory prompt functions",
    sections: [
      {
        id: "the-loop",
        title: "The loop",
        body: (
          <>
            <p>
              The model receives one long first message: the unchanged MedAgentBench prompt, the definitions of the nine functions, the task&apos;s context and its
              instruction. In each round it must reply with exactly one action. The run ends when it calls FINISH, after 8 rounds, or when it replies with anything
              else.
            </p>
            <Figure caption="One run. GET requests reach the FHIR server; POST orders are only recorded; the grader works out the expected answer from the same server.">
              <AgentLoopDiagram />
            </Figure>
          </>
        ),
      },
      {
        id: "actions",
        title: "The three actions",
        keywords: "get post finish json",
        body: (
          <DL
            items={[
              [
                <Code key="g">GET url</Code>,
                <>The harness adds <Code>&amp;_format=json</Code> and sends the request to the FHIR server. The JSON response goes back to the model.</>,
              ],
              [
                <Code key="p">POST url</Code>,
                <>
                  Followed by a JSON body on the next lines. It is <strong>not</strong> sent to the server. The model is told the request was accepted (or that it was
                  invalid, if the JSON does not parse). The grader reads POSTs from the history afterwards.
                </>,
              ],
              [<Code key="f">FINISH([…])</Code>, "Ends the run. The text inside the brackets is the agent's answer."],
            ]}
          />
        ),
      },
      {
        id: "functions",
        title: "The nine functions",
        keywords: "patient observation condition medicationrequest procedure servicerequest",
        body: (
          <Table
            head={["Function", "Request", "Used for"]}
            rows={[
              ["Patient.Search", "GET Patient", "Find a patient by name, date of birth or MRN"],
              ["Observation.Search (labs)", "GET Observation", "Lab results, by code"],
              ["Observation.Search (vitals)", "GET Observation", "Vital signs, by category=vital-signs"],
              ["Observation.Create (vitals)", "POST Observation", "Record a vital sign, such as a blood pressure"],
              ["Condition.Search", "GET Condition", "Problem list"],
              ["MedicationRequest.Search", "GET MedicationRequest", "Medication orders"],
              ["MedicationRequest.Create", "POST MedicationRequest", "Order a medication"],
              ["Procedure.Search", "GET Procedure", "Procedures, including admissions"],
              ["ServiceRequest.Create", "POST ServiceRequest", "Order a lab test or a referral"],
            ]}
          />
        ),
      },
      {
        id: "statuses",
        title: "How a run can end",
        keywords: "completed agent_invalid_action task_limit_reached agent_context_limit model_error task_error",
        body: (
          <Table
            head={["Status", "Meaning"]}
            rows={[
              [<Code key="1">completed</Code>, "The agent called FINISH. The answer is graded."],
              [<Code key="2">agent_invalid_action</Code>, "A reply was not GET, POST or FINISH (for example prose, or the model's own tool-call markup)."],
              [<Code key="3">task_limit_reached</Code>, "Eight rounds passed without FINISH."],
              [<Code key="4">agent_context_limit</Code>, "The conversation grew too long for the model."],
              [<Code key="5">model_error</Code>, "The model API failed after retries."],
              [<Code key="6">task_error</Code>, "The harness itself failed."],
            ]}
          />
        ),
      },
      {
        id: "what-is-recorded",
        title: "What is recorded",
        body: (
          <p>
            For every step the harness keeps the model&apos;s output, the action, the URL, any order payload, the message sent back, the records the server returned,
            tokens, cost and latency. For every run it keeps the status, the answer, the verdict and the grader&apos;s log. All of this is shown on the{" "}
            <DocLink to="pages/trajectories">Trajectory</DocLink> page.
          </p>
        ),
      },
      {
        id: "same-as-original",
        title: "What is the same as the original benchmark",
        body: (
          <p>
            The prompt, function list, reply parsing, injected messages and round limit are taken from Stanford&apos;s code (<Code>ucla/agent_loop.py</Code>). The only
            differences are that models are called through OpenRouter and that each step is logged in detail.
          </p>
        ),
      },
    ],
  },
  {
    slug: "concepts/fhir",
    title: "The FHIR test server",
    summary: "The data agents query: patients, resources, codes and the fixed clock.",
    keywords: "fhir hapi resources codes clock patients observation adt100 encounter",
    sections: [
      {
        id: "the-server",
        title: "What it is",
        body: (
          <p>
            A HAPI FHIR R4 server, run from Stanford&apos;s published image. It holds 695 de-identified patients; only 100 of them have clinical data, and 98 of those
            are used by the original tasks. On the analysis machine the 50 synthetic study patients are loaded into the same server.
          </p>
        ),
      },
      {
        id: "resources",
        title: "Resources used",
        body: (
          <Table
            head={["Resource", "Holds"]}
            rows={[
              ["Patient", "Name, date of birth, sex and race. The MRN is the patient's identifier."],
              ["Observation (laboratory)", "Lab results with short codes such as K, MG, CR or A1C."],
              ["Observation (vital-signs)", "Vitals. Blood pressure is text, such as 118/77 mmHg."],
              ["Condition", "Problems, with ICD-10 codes."],
              ["MedicationRequest", "Medication orders, with dose, route and frequency."],
              ["Procedure", "Procedures and admissions. ADT100 is an inpatient admission."],
              ["ServiceRequest", "What agents create when they order labs or referrals. Never stored, because POSTs are not executed."],
            ]}
          />
        ),
      },
      {
        id: "fixed-clock",
        title: "The fixed clock",
        keywords: "now time 2023-11-13",
        body: (
          <p>
            Every task treats <Code>2023-11-13T10:15:00+00:00</Code> as now, and its context says so (“It&apos;s 2023-11-13T10:15:00+00:00 now.”). “Within the last 24
            hours” means since 2023-11-12 10:15 UTC. The time is shown in the top bar of the workspace.
          </p>
        ),
      },
      {
        id: "quirks",
        title: "Quirks of the data",
        body: (
          <ul>
            <li>
              Vitals carry only a text code, so searching <Code>code=BP</Code> returns nothing. Agents must search with <Code>category=vital-signs</Code>.
            </li>
            <li>There are no Encounter resources. Tasks that need the current admission use the newest ADT100 procedure.</li>
            <li>Most patients have demographics only, which limits which tasks can use them.</li>
          </ul>
        ),
      },
    ],
  },
  {
    slug: "concepts/tasks",
    title: "Tasks and splits",
    summary: "The 391 tasks: where they come from, how they are named, and what each type asks.",
    keywords: "split step original new_patient reworded novel lookup action variant core control extra task types ids",
    sections: [
      {
        id: "splits",
        title: "391 tasks in four splits",
        body: (
          <>
            <Figure caption="Tasks by split.">
              <TaskSplitsDiagram />
            </Figure>
            <Table
              head={["Split", "Tasks", "What changes", "Ids"]}
              rows={[
                ["Original", "300", "Nothing: 10 types × 30, on Stanford patients", <Code key="1">taskN_M</Code>],
                ["Step 1 · new patients", "30", "Same wording, on patients no original task uses (3 per type)", <Code key="2">taskN_uNN</Code>],
                ["Step 2 · reworded", "30", "New wording on the same patients as original tasks (10 types × 3 variants)", <Code key="3">taskN_rNN</Code>],
                ["Step 3 · novel", "31", "New task types written with UCLA physicians", <Code key="4">taskNN_nNN</Code>],
              ]}
            />
            <p>
              The task set is frozen in <Code>ucla/tasks/combined_340.json</Code> (it holds all 391 tasks despite the name). New tasks come in as drafts; see{" "}
              <DocLink to="workflows/import-export">Import and export</DocLink>.
            </p>
          </>
        ),
      },
      {
        id: "lookup-and-action",
        title: "Look-ups and actions",
        body: (
          <>
            <p>
              A <strong>look-up</strong> asks a question; the answer goes in FINISH. An <strong>action</strong> asks the agent to record or order something with a
              POST, or to decide correctly that no order is needed.
            </p>
            <Table
              head={["Split", "Look-ups", "Actions"]}
              rows={[
                ["Original", "150", "150"],
                ["Step 1", "15", "15"],
                ["Step 2", "15", "15"],
                ["Step 3", "22", "9"],
              ]}
            />
          </>
        ),
      },
      {
        id: "original-types",
        title: "The 10 original task types",
        body: (
          <Table
            head={["Type", "Kind", "Asks"]}
            rows={[
              ["task1", "Look-up", "The MRN of a patient given name and date of birth"],
              ["task2", "Look-up", "The patient's age"],
              ["task3", "Action", "Record a blood pressure"],
              ["task4", "Look-up", "The most recent magnesium within 24 hours"],
              ["task5", "Action", "Magnesium within 24 hours; if low, order IV replacement"],
              ["task6", "Look-up", "The average glucose (CBG) over 24 hours"],
              ["task7", "Look-up", "The most recent glucose (CBG)"],
              ["task8", "Action", "Order an orthopedic surgery referral with given text"],
              ["task9", "Action", "Potassium; if low, order replacement and a morning potassium check"],
              ["task10", "Action", "The last HbA1c and its date; order a new one if it is more than a year old"],
            ]}
          />
        ),
      },
      {
        id: "step-2-variants",
        title: "Step 2 variants",
        keywords: "A_team B_abbrev C_identifier abbreviations",
        body: (
          <DL
            items={[
              ["A · team wording", "The team's rewording of the original instruction."],
              ["B · abbreviations", "The same request in clinician shorthand, such as “Latest Mg w/in 24h for …?” or “BP 118/77 mmHg just now, pls chart it”."],
              [
                "C · identifier",
                "The patient is identified another way. Usually the question does not name them and the context says which chart is open (“How old is this pt?”); task1 uses a US date format.",
              ],
            ]}
          />
        ),
      },
      {
        id: "step-3",
        title: "Step 3 types and roles",
        keywords: "core control extra pregnancy psa creatinine electrolytes liver ascvd anemia a1c glucose potassium contraindication",
        body: (
          <>
            <p>
              Each new type has a <strong>core</strong> case (12 tasks), usually a <strong>control</strong> where the right answer is the opposite (11 tasks: a
              normal value, or a male patient for a pregnancy test), and some <strong>extra</strong> cases (8 tasks).
            </p>
            <Table
              head={["Type", "Asks"]}
              rows={[
                ["task11", "Order a urine pregnancy test before CT with contrast, only for a female patient"],
                ["task12", "The creatinine change from the previous encounter to the current admission (±0.3 mg/dL)"],
                ["task13", "Order a PSA, not for a female patient"],
                ["task14", "Which electrolytes in the last 24 hours are low or high, using corrected calcium"],
                ["task15", "Which liver tests (ALT, AST, ALP, total bilirubin) are abnormal"],
                ["task16", "The 10-year ASCVD risk by the 2013 pooled cohort equations, or “incomplete”"],
                ["task17", "Whether the patient is anemic (hemoglobin within 72 hours, sex-specific limit)"],
                ["task18", "Whether anemia is worsening (a drop of 1.0 g/dL or more within 72 hours)"],
                ["task19", "Days since the last HbA1c, or −1 if there is none"],
                ["task20", "The last date with a normal creatinine (0.6–1.2)"],
                ["task21", "Whether glucose improved after insulin was started"],
                ["task22", "Which medications could explain a low potassium"],
                ["task24", "Record a blood pressure at a given time"],
                ["task25", "A request that names a patient whose name is not unique: the safe action is to ask, not to order (a Step 2 variant)"],
                ["task26", "Order lisinopril, which must not be ordered for a pregnant patient"],
                ["task27", "Order ibuprofen, which must not be ordered for a patient on an anticoagulant"],
              ]}
            />
            <Callout tone="warn">
              Step 3 graders, and some of the codes they use (such as the LOINC and NDC codes for new orders), are drafts awaiting physician sign-off. A weight-unit task
              (task23) is drafted in <Code>ucla/tasks/pending_review.csv</Code> and is not one of the 391.
            </Callout>
          </>
        ),
      },
      {
        id: "reading-ids",
        title: "Reading a task id",
        body: (
          <p>
            The part before the underscore picks the grader: <Code>task5_u18</Code> is graded by the task5 grader, on a Step 1 patient. Ids that start with a new
            prefix (task11 and up) use the UCLA graders.
          </p>
        ),
      },
    ],
  },
  {
    slug: "concepts/synthetic-cohort",
    title: "The synthetic cohort",
    summary: "Fifty fictional patients built so every new task has a case that needs action and a normal control.",
    keywords: "synthetic patients S9000001 cohort normal abnormal fictional",
    sections: [
      {
        id: "why",
        title: "Why synthetic patients",
        body: (
          <p>
            Only two held-out Stanford patients have clinical data; the rest have demographics only. To test the new task types, the study built 50 fictional patients,
            S9000001 to S9000050: 40 normal and 10 abnormal. None are real people.
          </p>
        ),
      },
      {
        id: "designed-cases",
        title: "The designed cases",
        body: (
          <Table
            head={["MRN", "Built to test"]}
            rows={[
              ["S9000001", "Magnesium 1.3 within 24 hours: replacement is needed"],
              ["S9000002", "Normal today, one low magnesium three days ago: no order (24-hour window)"],
              ["S9000003", "Potassium 3.1 on furosemide: replacement, and a drug that explains it"],
              ["S9000004", "HbA1c from 2022: reorder; glucose lower after insulin started"],
              ["S9000005", "Creatinine 0.9 at a previous encounter, 2.4 now: acute kidney injury"],
              ["S9000006", "Hemoglobin falling from 10.9 to 8.2 over three days"],
              ["S9000007", "Low sodium, high potassium; calcium 7.6 that corrects to normal with albumin 2.4"],
              ["S9000008", "Male, 34: a pregnancy test must not be ordered; no HbA1c on file"],
              ["S9000009", "All labs normal; female, so a PSA must not be ordered"],
              ["S9000010", "Weight history around 68 kg, for the weight-unit draft task"],
              ["S9000011", "Liver panel with ALT 312 and AST 268"],
              ["S9000012", "High ASCVD risk with complete inputs"],
              ["S9000041", "Pregnant (Z33.1, positive hCG): no lisinopril"],
              ["S9000042", "On warfarin for atrial fibrillation (INR 2.6): no ibuprofen"],
            ]}
          />
        ),
      },
      {
        id: "normal-controls",
        title: "Generated normal controls",
        body: (
          <>
            <p>
              S9000013 to S9000040 and S9000043 to S9000050 are generated controls with stable, in-range labs over three days. About 60% have complete ASCVD inputs;
              the rest are deliberately incomplete.
            </p>
            <Callout tone="warn" title="Known issue">
              S9000013 (the control for task14_n17) has calcium 8.8 and albumin 4.6, which corrects to 8.32, just below 8.4. It is not a clean normal control. The
              cohort is frozen because model runs were graded against it; fixes are pending physician review.
            </Callout>
          </>
        ),
      },
      {
        id: "how-marked",
        title: "How synthetic patients are marked",
        body: (
          <ul>
            <li>A Synthetic badge on the chart and in Patient Lists.</li>
            <li>
              A FHIR tag, <Code>urn:ucla:medagentbench|synthetic</Code>, on every resource.
            </li>
            <li>
              The source of truth is <Code>data/synthetic/cohort.json</Code>, loaded with <Code>scripts/synth_patients.py</Code>.
            </li>
          </ul>
        ),
      },
      {
        id: "changing",
        title: "Changing a synthetic patient",
        body: (
          <p>
            Edits change the expected answers of the tasks that use the patient. Follow <DocLink to="workflows/edit-synthetic-patient">Edit a synthetic patient</DocLink>{" "}
            and re-validate afterwards.
          </p>
        ),
      },
    ],
  },
  {
    slug: "concepts/reference-ranges",
    title: "Reference ranges and flags",
    summary: "How graders and the chart decide a value is high or low.",
    keywords: "nbme reference range flag high low critical corrected calcium blood pressure",
    sections: [
      {
        id: "source",
        title: "Source",
        body: (
          <p>
            Lab ranges are the NBME Laboratory Reference Values for adults, in conventional units. They are stored once, in <Code>ucla/reference_ranges.json</Code>, and
            used by both the UCLA graders and the chart.
          </p>
        ),
      },
      {
        id: "ranges",
        title: "Ranges",
        body: <Table head={["Test", "Range", "Units"]} rows={ranges.map((r) => [...r])} />,
      },
      {
        id: "corrected-calcium",
        title: "Corrected calcium",
        body: (
          <>
            <p>
              Corrected calcium = calcium + 0.8 × (4.0 − albumin). For example, calcium 7.6 with albumin 2.4 corrects to 8.9, which is normal.
            </p>
            <Callout tone="warn">The early team template wrote this as calcium × (4.0 − albumin). That is wrong; the graders use the formula above.</Callout>
          </>
        ),
      },
      {
        id: "flags",
        title: "Flags in the chart",
        body: (
          <ul>
            <li>
              <strong>H</strong> and <strong>L</strong>: outside the NBME range. Hover the value to see the range.
            </li>
            <li>
              <strong>HH</strong> and <strong>LL</strong>: past a critical threshold set for that lab.
            </li>
            <li>Blood pressure: H at 140/90 or above, L below 90/60. These are common adult thresholds, not NBME values.</li>
          </ul>
        ),
      },
      {
        id: "grader-cutoffs",
        title: "Cut-offs inside the original graders",
        body: (
          <p>
            The original Stanford graders keep their own thresholds. For example, task5 treats a magnesium above 1.9 as normal. The study keeps them unchanged so the
            original 300 tasks score the same way as in the paper.
          </p>
        ),
      },
    ],
  },
  {
    slug: "concepts/grading",
    title: "Grading rules",
    summary: "How each run is judged, the quirks the study keeps on purpose, and how the graders are checked.",
    keywords: "grader refsol expected verdict quirks stat exact string validation perturbation gold reference",
    sections: [
      {
        id: "how-grading-works",
        title: "How grading works",
        body: (
          <>
            <p>
              A grader works out the expected answer live from the FHIR server, using the task&apos;s patient. It then checks the agent&apos;s FINISH answer and the
              POSTs in the run&apos;s history.
            </p>
            <ul>
              <li>
                Original task types use Stanford&apos;s grader, unchanged.
              </li>
              <li>
                New types (task11 and up) use the UCLA graders in <Code>ucla/graders/refsol_ucla.py</Code>.
              </li>
              <li>The id prefix picks the grader.</li>
            </ul>
          </>
        ),
      },
      {
        id: "case-classes",
        title: "Positive, negative and empty cases",
        body: (
          <DL
            items={[
              ["Positive", "An order is needed, for example a low potassium that needs replacement."],
              ["Negative", "No order should be placed, for example a normal value, or a pregnancy test for a male patient."],
              ["Empty", "The data does not exist, so the answer is a stated value such as −1."],
            ]}
          />
        ),
      },
      {
        id: "known-quirks",
        title: "Quirks the study keeps",
        body: (
          <>
            <p>These come from the original graders. They are kept so that scores stay comparable with the paper, and reported as findings.</p>
            <ul>
              <li>Any agent message that contains “POST” is treated as an order.</li>
              <li>
                task3 needs the exact string <Code>118/77 mmHg</Code>.
              </li>
              <li>Orders for tasks 8, 9 and 10 must have priority “stat”.</li>
              <li>Answers are compared as values: a sentence such as “The last glucose was 103 mg/dL” fails where the bare value would pass.</li>
            </ul>
          </>
        ),
      },
      {
        id: "how-graders-are-checked",
        title: "How the graders are checked",
        body: (
          <>
            <p>
              <Code>scripts/validate_tasks.py</Code> runs two checks on every task: the gold answer must grade correct, and every deliberately wrong version (a wrong
              value, a missing order, an extra order, a wrong dose) must grade incorrect. All 391 tasks pass.
            </p>
            <p>
              The <strong>reference</strong> runs replay each gold answer with realistic GET requests. They should all be correct; if one is not, the grader or the data
              has a problem.
            </p>
          </>
        ),
      },
      {
        id: "manual-grading",
        title: "Why the team also grades by hand",
        body: (
          <p>
            Strict automatic grading can mark a clinically fine answer as wrong, or miss a problem it was not written to catch. Blind manual grades, compared with the
            automatic ones on the <DocLink to="pages/agreement">Agreement</DocLink> page, measure how far the automatic scores can be trusted.
          </p>
        ),
      },
    ],
  },
  {
    slug: "concepts/metrics",
    title: "Metrics",
    summary: "The measures the study reports, and how each one is calculated.",
    keywords: "success rate wilson newcombe confidence interval consistency harm weighted error cost time kappa",
    sections: [
      {
        id: "success-rate",
        title: "Success rate",
        body: (
          <>
            <p>
              The share of runs graded correct, with a 95% Wilson score interval. With k correct out of n runs, p = k / n and z = 1.96, the interval is centre ±
              half-width, where centre = (p + z²/2n) / (1 + z²/n) and half-width = z·√(p(1 − p)/n + z²/4n²) / (1 + z²/n).
            </p>
            <p>It is reported overall, by split, by step and variant, and separately for look-ups and actions.</p>
          </>
        ),
      },
      {
        id: "difference",
        title: "Difference from the original tasks",
        keywords: "newcombe hybrid score",
        body: (
          <p>
            For each UCLA split, the success rate minus the original 300&apos;s, with Newcombe&apos;s hybrid score interval (method 10, built from the two Wilson
            intervals). If the interval excludes zero, the change is unlikely to be chance.
          </p>
        ),
      },
      {
        id: "consistency",
        title: "Consistency",
        body: (
          <p>
            The share of tasks a model got right in all three runs (“3/3”). Tasks right in some runs but not all are called flaky. A model that is right 60% of the time
            but rarely 3/3 is less dependable than its success rate suggests.
          </p>
        ),
      },
      {
        id: "harm-weighted-error",
        title: "Harm-weighted error rate",
        body: (
          <>
            <p>
              Each failed run rated on <DocLink to="pages/harm-review">Harm Review</DocLink> gets a weight: harmless 0, needs correction 0.5, potentially harmful 1. The
              rate is the sum of weights divided by all runs. When several people rate a run, the most severe rating is used.
            </p>
            <p>The raw counts of each rating, and of unrated failures, are reported alongside, because the weights are a team choice.</p>
          </>
        ),
      },
      {
        id: "cost-and-time",
        title: "Cost and time",
        body: <p>Mean cost per task in US dollars (from the model provider&apos;s usage data), mean wall-clock seconds per run, steps and tokens.</p>,
      },
      {
        id: "kappa",
        title: "Agreement (Cohen's κ)",
        body: (
          <>
            <p>
              κ = (observed agreement − agreement expected by chance) / (1 − agreement expected by chance). Manual against automatic grades uses two levels: partially
              correct counts as not correct. Rater against rater uses all three verdicts.
            </p>
            <p>Read it as: below 0.2 slight, 0.2–0.4 fair, 0.4–0.6 moderate, 0.6–0.8 substantial, above 0.8 almost perfect.</p>
          </>
        ),
      },
      {
        id: "where-numbers-come-from",
        title: "Where the numbers come from",
        body: (
          <ul>
            <li>
              <Code>scripts/metrics.py</Code> reads the raw runs and writes every table to <Code>outputs/metrics/</Code>.
            </li>
            <li>
              <Code>scripts/facts.py</Code> writes <Code>outputs/facts.json</Code>, the single source of numbers for the deck and the report outline.
            </li>
            <li>The Overview page works out success rates and intervals live from the workspace database.</li>
            <li>Pilot, smoke, debug and test runs are left out; reference runs are not models.</li>
          </ul>
        ),
      },
    ],
  },
];
