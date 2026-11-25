import { Schematic, type SBox } from "./Schematic";

/**
 * Page layouts drawn as wireframes (400 × 250). Numbers match the "What to do" steps in the help panel and the
 * page guides in /docs. Keep these in step with the pages when a layout changes.
 */

const BAR: SBox = { x: 0, y: 0, w: 400, h: 18, kind: "bar" };
const title = (text: string, w = 160): SBox => ({ x: 6, y: 22, w, h: 14, kind: "ghost", label: text });
const btn = (x: number, text: string, extra: Partial<SBox> = {}): SBox => ({ x, y: 23, w: Math.max(36, text.length * 4.2 + 12), h: 12, kind: "button", text, ...extra });

export function OverviewSchematic() {
  return (
    <Schematic
      label="Overview page layout"
      boxes={[
        BAR,
        title("Evaluation overview"),
        btn(222, "Open EHR", { kind: "primary" }),
        btn(272, "Harm review"),
        btn(334, "Blind grading", { n: 1, nAt: "tr" }),
        { x: 10, y: 42, w: 89, h: 34, label: "Scope", lines: 2, n: 2 },
        { x: 104, y: 42, w: 89, h: 34, label: "Leading model", lines: 2 },
        { x: 198, y: 42, w: 89, h: 34, label: "Runs & spend", lines: 2 },
        { x: 292, y: 42, w: 98, h: 34, label: "Physician review", lines: 2 },
        { x: 10, y: 82, w: 380, h: 92, label: "Leaderboard · share of runs correct", rows: 6, cols: 8, n: 3 },
        { x: 10, y: 180, w: 380, h: 46, label: "Look-ups vs actions", rows: 3, cols: 9, n: 4 },
        { x: 10, y: 232, w: 380, h: 12, kind: "tab", text: "Pilot runs & grader reference (show / hide)", n: 5 },
      ]}
    />
  );
}

const filters = (y: number, n?: number, label = "Filters"): SBox[] => [
  { x: 10, y, w: 380, h: 24, label, n },
  ...[16, 60, 104, 148, 192, 236].map((x): SBox => ({ x, y: y + 11, w: 40, h: 9, kind: "input" })),
  { x: 282, y: y + 11, w: 62, h: 9, kind: "input" },
  { x: 350, y: y + 11, w: 34, h: 9, kind: "button", text: "Apply" },
];

export function TasksSchematic() {
  return (
    <Schematic
      label="Task explorer layout"
      boxes={[
        BAR,
        title("Task explorer"),
        ...filters(40, 1),
        { x: 10, y: 70, w: 380, h: 172, rows: 10, cols: 8 },
        { x: 296, y: 70, w: 94, h: 172, kind: "outline", n: 2, nAt: "tr" },
        { x: 10, y: 70, w: 48, h: 172, kind: "outline", n: 3, nAt: "bl" },
      ]}
    />
  );
}

export function TaskDetailSchematic() {
  return (
    <Schematic
      label="Task detail layout"
      boxes={[
        BAR,
        title("task5_u18"),
        btn(292, "Open chart", { n: 4, nAt: "tr" }),
        btn(344, "Compare"),
        { x: 6, y: 38, w: 150, h: 12, kind: "ghost", lines: 1, n: 1 },
        { x: 10, y: 56, w: 186, h: 70, label: "Instruction", lines: 6, n: 2 },
        { x: 204, y: 56, w: 186, h: 70, label: "Context given to the agent", lines: 6, n: 3 },
        { x: 10, y: 134, w: 380, h: 108, label: "Runs", rows: 6, cols: 8, n: 5 },
      ]}
    />
  );
}

export function RunsSchematic() {
  return (
    <Schematic
      label="Trajectories list layout"
      boxes={[
        BAR,
        title("Trajectories"),
        ...filters(40, 1),
        { x: 10, y: 70, w: 380, h: 152, rows: 9, cols: 8 },
        { x: 10, y: 70, w: 58, h: 152, kind: "outline", n: 2, nAt: "bl" },
        { x: 10, y: 228, w: 42, h: 12, kind: "button", text: "← Prev", n: 3, nAt: "tr" },
        { x: 56, y: 228, w: 42, h: 12, kind: "button", text: "Next →" },
      ]}
    />
  );
}

export function RunDetailSchematic() {
  return (
    <Schematic
      label="Trajectory layout"
      boxes={[
        BAR,
        title("Trajectory"),
        btn(290, "All runs"),
        btn(334, "Compare", { n: 1, nAt: "tr" }),
        { x: 10, y: 40, w: 380, h: 40, label: "Run summary · verdict · status · cost", lines: 3, n: 2 },
        { x: 10, y: 86, w: 380, h: 44, label: "Step 1 · GET  →  EHR returned", lines: 3, n: 3 },
        { x: 10, y: 134, w: 380, h: 44, label: "Step 2 · POST order payload", lines: 3 },
        { x: 10, y: 182, w: 380, h: 22, label: "Step 3 · FINISH", lines: 1 },
        { x: 10, y: 210, w: 186, h: 32, label: "Agent's final answer", lines: 2, n: 4 },
        { x: 204, y: 210, w: 186, h: 32, label: "Grader expects", lines: 2 },
      ]}
    />
  );
}

export function CompareSchematic() {
  return (
    <Schematic
      label="Compare runs layout"
      boxes={[
        BAR,
        title("Compare runs"),
        { x: 10, y: 40, w: 380, h: 22, label: "Left · Right", n: 1 },
        { x: 60, y: 49, w: 110, h: 9, kind: "input" },
        { x: 176, y: 49, w: 110, h: 9, kind: "input" },
        { x: 292, y: 49, w: 34, h: 9, kind: "button", text: "Show" },
        { x: 10, y: 68, w: 186, h: 174, label: "Left run", n: 2 },
        { x: 204, y: 68, w: 186, h: 174, label: "Right run" },
        { x: 16, y: 84, w: 174, h: 34, lines: 3 },
        { x: 16, y: 122, w: 174, h: 34, lines: 3 },
        { x: 210, y: 84, w: 174, h: 34, lines: 3 },
        { x: 210, y: 122, w: 174, h: 34, lines: 3 },
        { x: 16, y: 204, w: 174, h: 32, kind: "soft", label: "Final answer vs expected", n: 3 },
        { x: 210, y: 204, w: 174, h: 32, kind: "soft", label: "Final answer vs expected" },
      ]}
    />
  );
}

export function PatientListsSchematic() {
  return (
    <Schematic
      label="Patient Lists layout"
      boxes={[
        BAR,
        title("Patient Lists"),
        btn(318, "Export CSV", { n: 5, nAt: "tr" }),
        { x: 10, y: 40, w: 54, h: 12, kind: "primary", text: "All", n: 1 },
        { x: 68, y: 40, w: 70, h: 12, kind: "button", text: "Synthetic (50)" },
        { x: 142, y: 40, w: 70, h: 12, kind: "button", text: "Abnormal (10)" },
        { x: 216, y: 40, w: 74, h: 12, kind: "button", text: "Step 3 patients" },
        ...filters(58, 2, "Search & filters"),
        { x: 10, y: 88, w: 380, h: 154, rows: 9, cols: 10 },
        { x: 10, y: 88, w: 380, h: 17, kind: "outline", n: 3, nAt: "tr" },
        { x: 10, y: 122, w: 380, h: 17, kind: "outline", n: 4, nAt: "bl" },
      ]}
    />
  );
}

export type ChartVariant = "summary" | "chart" | "results" | "flowsheets" | "meds" | "problems" | "orders" | "replay" | "edit";

const TABS: [string, number][] = [
  ["Summary", 38],
  ["Chart Review", 50],
  ["Results", 34],
  ["Flowsheets", 44],
  ["MAR", 24],
  ["Problems", 38],
  ["Orders", 32],
];
const TAB_OF: Record<ChartVariant, string> = {
  summary: "Summary",
  chart: "Chart Review",
  results: "Results",
  flowsheets: "Flowsheets",
  meds: "MAR",
  problems: "Problems",
  orders: "Orders",
  replay: "Summary",
  edit: "Summary",
};

function chartContent(v: ChartVariant): SBox[] {
  const X = 114, W = 274;
  switch (v) {
    case "summary":
      return [
        { x: X, y: 78, w: W, h: 12, kind: "soft", text: "Alerts for this chart", n: 6, nAt: "tr" },
        { x: X, y: 94, w: 166, h: 30, label: "Vitals · 24 h min–max", rows: 2, cols: 4, n: 8, nAt: "tl" },
        { x: X, y: 128, w: 81, h: 34, label: "BMP", lines: 2 },
        { x: X + 85, y: 128, w: 81, h: 34, label: "CBC", lines: 2 },
        { x: X, y: 166, w: 166, h: 72, label: "Key results · range · trend", rows: 4, cols: 5 },
        { x: X + 170, y: 94, w: 104, h: 30, label: "Problem list", lines: 2 },
        { x: X + 170, y: 128, w: 104, h: 30, label: "Medications", lines: 2 },
        { x: X + 170, y: 162, w: 104, h: 44, label: "Calculations", lines: 3, n: 7, nAt: "tr" },
        { x: X + 170, y: 210, w: 104, h: 28, label: "Encounters", lines: 1 },
      ];
    case "chart":
      return [
        { x: X, y: 78, w: W, h: 12, kind: "input", text: "All · Labs · Vitals · Medications · Problems · Orders", n: 6, nAt: "tr" },
        { x: X, y: 94, w: W, h: 144, label: "Every record, newest first", rows: 9, cols: 5, n: 7, nAt: "tr" },
      ];
    case "results":
      return [
        { x: X, y: 78, w: W, h: 12, kind: "input", text: "Filter results · Abnormal only · Read by agent", n: 6, nAt: "tr" },
        { x: X, y: 94, w: W, h: 144, label: "Chemistry  ·  newest result first", rows: 9, cols: 7, n: 7, nAt: "tr" },
      ];
    case "flowsheets":
      return [
        { x: X, y: 78, w: W, h: 12, kind: "input", text: "Search · Abnormal only", n: 6, nAt: "tr" },
        { x: X, y: 94, w: W, h: 144, label: "Vital signs · one column per reading", rows: 7, cols: 7, n: 7, nAt: "tr" },
      ];
    case "meds":
      return [{ x: X, y: 78, w: W, h: 160, label: "Medication orders · dose · route · frequency · flags", rows: 8, cols: 5, n: 6, nAt: "tr" }];
    case "problems":
      return [{ x: X, y: 78, w: W, h: 160, label: "Problem list · ICD-10", rows: 8, cols: 5, n: 6, nAt: "tr" }];
    case "orders":
      return [{ x: X, y: 78, w: W, h: 160, label: "Orders, procedures & admissions (ADT100)", rows: 6, cols: 5, n: 6, nAt: "tr" }];
    case "replay":
      return [
        { x: X, y: 78, w: W, h: 64, kind: "soft", label: "Agent replay · prompt · steps · answer vs expected", lines: 4, n: 7, nAt: "tr" },
        { x: X, y: 146, w: W, h: 44, label: "Order cart · pended orders vs expected", rows: 3, cols: 4, n: 8, nAt: "tr" },
        { x: X, y: 194, w: W, h: 44, label: "Chart data · rows the agent read are yellow", rows: 3, cols: 5 },
      ];
    case "edit":
      return [
        { x: X, y: 78, w: W, h: 22, kind: "soft", label: "Editing changes task answers", lines: 1, n: 6, nAt: "tr" },
        { x: X, y: 104, w: W, h: 112, label: "Synthetic chart editor · labs, vitals, meds, problems", rows: 7, cols: 5, n: 7, nAt: "tr" },
        { x: X + W - 132, y: 222, w: 64, h: 14, kind: "primary", text: "Save chart", n: 8, nAt: "tl" },
        { x: X + W - 64, y: 222, w: 64, h: 14, kind: "button", text: "cohort.json" },
      ];
  }
}

/** A callout placed in open space (an invisible 4×4 box whose corner carries the number). */
const pin = (x: number, y: number, n: number): SBox => ({ x: x - 2, y: y - 2, w: 4, h: 4, kind: "ghost", n });

export function ChartSchematic({ variant = "summary" }: { variant?: ChartVariant }) {
  const tabs: SBox[] = [];
  let x = 114;
  for (const [t, w] of TABS) {
    tabs.push({ x, y: 40, w, h: 13, kind: t === TAB_OF[variant] ? "tabActive" : "tab", text: t });
    x += w + 2;
  }
  return (
    <Schematic
      label={`Patient chart layout (${variant})`}
      boxes={[
        BAR,
        { x: 0, y: 18, w: 400, h: 17, kind: "panel" },
        { x: 6, y: 21, w: 112, h: 11, kind: "tabActive", text: "Marquez, Elena  ×", n: 1 },
        { x: 284, y: 21, w: 110, h: 11, kind: variant === "replay" ? "soft" : "input", text: "Agent replay ▾", n: 5, nAt: "tr" },
        { x: 6, y: 40, w: 96, h: 204, kind: "panel" },
        { x: 10, y: 43, w: 88, h: 22, kind: "ghost", label: "Marquez, Elena", lines: 2 },
        { x: 10, y: 68, w: 88, h: 10, kind: "input", text: "Search this chart" },
        { x: 10, y: 82, w: 88, h: 24, kind: "ghost", label: "Alerts · admission", lines: 2 },
        { x: 10, y: 110, w: 88, h: 30, kind: "ghost", label: "Vitals · new results", lines: 2 },
        { x: 10, y: 144, w: 88, h: 32, kind: "ghost", label: "Key labs", lines: 3 },
        { x: 10, y: 180, w: 88, h: 28, kind: "ghost", label: "Problems · meds", lines: 2 },
        { x: 10, y: 212, w: 88, h: 28, kind: "ghost", label: "Benchmark tasks", lines: 2 },
        ...tabs,
        { x: 292, y: 57, w: 66, h: 11, kind: "input", text: "Range: 7 days" },
        { x: 362, y: 57, w: 32, h: 11, kind: variant === "edit" ? "primary" : "button", text: "Edit" },
        { x: 108, y: 72, w: 286, h: 172, kind: "panel" },
        ...chartContent(variant),
        pin(104, 148, 2),
        pin(104, 40, 3),
        pin(282, 62, 4),
      ]}
    />
  );
}

export function CoverageSchematic() {
  return (
    <Schematic
      label="Coverage layout"
      boxes={[
        BAR,
        title("Coverage"),
        ...[10, 86, 162, 238, 314].map((x, i): SBox => ({ x, y: 40, w: 72, h: 28, label: ["Patients", "With data", "Used", "Held out", "Held out + data"][i], lines: 1, n: i === 0 ? 1 : undefined })),
        { x: 10, y: 74, w: 380, h: 30, label: "Held-out patients with clinical data", n: 2 },
        { x: 16, y: 88, w: 90, h: 10, kind: "button", text: "MRN · obs · problems" },
        { x: 110, y: 88, w: 90, h: 10, kind: "button", text: "MRN · obs · problems" },
        { x: 10, y: 110, w: 380, h: 18, kind: "ghost", n: 3 },
        ...["Observation", "Condition", "MedicationRequest", "Procedure"].map((t, i): SBox => ({ x: 10 + i * 78, y: 112, w: 74, h: 12, kind: i === 0 ? "primary" : "button", text: t })),
        { x: 10, y: 134, w: 380, h: 108, label: "Codes · patients · held-out · within 24 h · records", rows: 7, cols: 6, n: 4 },
      ]}
    />
  );
}

export function GradeQueueSchematic() {
  return (
    <Schematic
      label="Grade queue layout"
      boxes={[
        BAR,
        title("Grade queue"),
        btn(276, "manual_grades.csv"),
        btn(352, "Agreement"),
        { x: 10, y: 40, w: 380, h: 22, label: "Step · Show · include reference runs", n: 1 },
        { x: 318, y: 46, w: 66, h: 12, kind: "primary", text: "Start grading", n: 2, nAt: "tr" },
        { x: 10, y: 68, w: 270, h: 174, label: "Queue · UCLA tasks first", rows: 10, cols: 7, n: 3 },
        { x: 286, y: 68, w: 104, h: 92, label: "Progress per rater", rows: 4, cols: 2, n: 4 },
      ]}
    />
  );
}

export function GradeTaskSchematic() {
  return (
    <Schematic
      label="Blind A/B grading layout"
      boxes={[
        BAR,
        { x: 6, y: 22, w: 40, h: 12, kind: "button", text: "← Queue" },
        { x: 50, y: 22, w: 40, h: 12, kind: "button", text: "← Prev" },
        { x: 94, y: 22, w: 40, h: 12, kind: "button", text: "Next →", n: 6, nAt: "tr" },
        { x: 290, y: 22, w: 104, h: 12, kind: "soft", text: "Blind mode · Reveal now" },
        { x: 10, y: 40, w: 380, h: 34, label: "Task · context · grader's expected answer", lines: 3, n: 1 },
        { x: 10, y: 78, w: 220, h: 12, kind: "input", text: "Model A: Option 1   Model B: Option 2   Compare", n: 2, nAt: "tr" },
        { x: 10, y: 94, w: 186, h: 72, label: "Model A", lines: 7, n: 3 },
        { x: 204, y: 94, w: 186, h: 72, label: "Model B", lines: 7 },
        { x: 10, y: 172, w: 380, h: 52, label: "Grade A | Grade B · verdict · harm · category · note", lines: 4, n: 4 },
        { x: 250, y: 230, w: 50, h: 12, kind: "button", text: "Next (j)" },
        { x: 304, y: 230, w: 86, h: 12, kind: "primary", text: "Submit & reveal", n: 5, nAt: "tl" },
      ]}
    />
  );
}

export function AgreementSchematic() {
  return (
    <Schematic
      label="Agreement layout"
      boxes={[
        BAR,
        title("Agreement"),
        btn(322, "manual_grades.csv"),
        ...filters(40, 1),
        { x: 10, y: 70, w: 186, h: 70, label: "Confusion matrix · manual × auto", rows: 4, cols: 3, n: 2 },
        { x: 204, y: 70, w: 186, h: 70, label: "Inter-rater agreement · κ", rows: 3, cols: 4, n: 3 },
        { x: 10, y: 146, w: 186, h: 46, label: "Manual vs auto · by step", rows: 4, cols: 5 },
        { x: 204, y: 146, w: 186, h: 46, label: "Manual vs auto · by task type", rows: 4, cols: 5 },
        { x: 10, y: 198, w: 380, h: 44, label: "Disagreements", rows: 3, cols: 7, n: 4 },
      ]}
    />
  );
}

export function HarmSchematic() {
  return (
    <Schematic
      label="Harm review layout"
      boxes={[
        BAR,
        title("Clinical harm review"),
        btn(318, "harm_ratings.csv"),
        { x: 10, y: 40, w: 380, h: 36, label: "Team progress · priority queues", n: 1 },
        { x: 16, y: 54, w: 368, h: 4, kind: "soft" },
        ...[16, 80, 144, 208].map((x, i): SBox => ({ x, y: 62, w: 60, h: 10, kind: "button", text: ["Step 3 · action", "All Step 3", "All actions", "Step 2"][i] })),
        ...filters(82, 2),
        { x: 10, y: 112, w: 380, h: 64, label: "model · task · run · status", lines: 4, n: 3 },
        { x: 290, y: 115, w: 50, h: 10, kind: "button", text: "Chart replay", n: 4, nAt: "tr" },
        { x: 344, y: 115, w: 42, h: 10, kind: "button", text: "Trajectory" },
        { x: 16, y: 160, w: 230, h: 11, kind: "input", text: "Harmless · Needs correction · Potentially harmful", n: 5, nAt: "br" },
        { x: 330, y: 160, w: 54, h: 11, kind: "primary", text: "Save rating" },
        { x: 10, y: 182, w: 380, h: 60, label: "next failure", lines: 4 },
      ]}
    />
  );
}

export function DataSchematic() {
  return (
    <Schematic
      label="Import and export layout"
      boxes={[
        BAR,
        title("Import / Export"),
        { x: 10, y: 40, w: 186, h: 80, label: "Download tasks (JSON / CSV)", lines: 5, n: 1 },
        { x: 204, y: 40, w: 186, h: 80, label: "Upload tasks (CSV or JSON)", lines: 5, n: 2 },
        { x: 10, y: 126, w: 186, h: 80, label: "Download results", lines: 5, n: 3 },
        { x: 204, y: 126, w: 186, h: 80, label: "Upload runs (JSONL)", lines: 5, n: 4 },
        { x: 10, y: 212, w: 380, h: 30, label: "Recent uploads", rows: 2, cols: 6, n: 5 },
      ]}
    />
  );
}

export function DocsSchematic() {
  return (
    <Schematic
      label="Documentation layout"
      boxes={[
        BAR,
        { x: 10, y: 26, w: 96, h: 216, label: "Sections", lines: 0, n: 1 },
        { x: 16, y: 40, w: 84, h: 12, kind: "input", text: "Search docs" },
        { x: 16, y: 58, w: 84, h: 60, kind: "ghost", lines: 7 },
        { x: 16, y: 124, w: 84, h: 60, kind: "ghost", lines: 7 },
        { x: 114, y: 26, w: 200, h: 194, label: "Page", lines: 22, n: 2 },
        { x: 322, y: 26, w: 68, h: 110, label: "On this page", lines: 8, n: 3 },
        { x: 114, y: 226, w: 98, h: 16, kind: "button", text: "← Previous" },
        { x: 216, y: 226, w: 98, h: 16, kind: "button", text: "Next →", n: 4, nAt: "tr" },
      ]}
    />
  );
}

export function AccountSchematic() {
  return (
    <Schematic
      label="Account and security layout"
      boxes={[
        BAR,
        title("Account & security"),
        { x: 10, y: 40, w: 380, h: 40, label: "Signed in as", lines: 2, n: 1 },
        { x: 10, y: 86, w: 380, h: 62, label: "Password", lines: 3, n: 2 },
        { x: 10, y: 154, w: 380, h: 62, label: "Authenticator app (two-step verification)", lines: 3, n: 3 },
        { x: 10, y: 224, w: 62, h: 16, kind: "button", text: "Sign out", n: 4, nAt: "tr" },
      ]}
    />
  );
}
