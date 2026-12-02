import studyResults from "@/data/study-results.json";
import studyAnalysis from "@/data/study-analysis.json";
import memoryStudy from "@/data/memory-study.json";
import step3Table from "@/data/step3-table.json";
import studyReview from "@/data/study-review.json";

export type PaperSection =
  | "Methods"
  | "Results"
  | "Sample Tasks"
  | "Trade-offs & Harm"
  | "Extensions"
  | "Supplement";

export interface CompleteModelRow {
  key: string;
  label: string;
  shortLabel: string;
  family: "gemini" | "claude" | "gpt" | "open";
  overallPassed: number;
  overallN: number;
  overallPct: number;
  ciLow: number;
  ciHigh: number;
  original: { passed: number; n: number; ciLow: number; ciHigh: number };
  new_patient: { passed: number; n: number; ciLow: number; ciHigh: number };
  reworded: { passed: number; n: number; ciLow: number; ciHigh: number };
  novel: { passed: number; n: number; ciLow: number; ciHigh: number };
  lookup: { passed: number; n: number };
  action: { passed: number; n: number };
  consistencyAll: { pass3: number; pass2: number; pass1: number; pass0: number };
  consistencyStep3: { pass3: number; pass2: number; pass1: number; pass0: number };
  meanLoopS: number;
  costUsd: number;
  costBasis: "billed" | "estimated";
  costBasisLabel: string;
  graderExceptions: number;
}

/**
 * Exact verified figures from webapp/paper-figures/{performance,consistency,efficiency}.csv
 * merged with live webapp/src/data/{study-results,study-analysis}.json.
 */
const SUPPLEMENTAL_BY_KEY: Record<
  string,
  {
    shortLabel: string;
    family: CompleteModelRow["family"];
    ciAll: [number, number];
    ciOrig: [number, number];
    ciS1: [number, number];
    ciS2: [number, number];
    ciS3: [number, number];
    lookup: [number, number];
    action: [number, number];
    consAll: [number, number, number, number];
    consS3: [number, number, number, number];
  }
> = {
  "gemini-4-neon-medium-agy": {
    shortLabel: "Gemini 4 Neon (Med)",
    family: "gemini",
    ciAll: [92.55, 96.16],
    ciOrig: [94.67, 97.89],
    ciS1: [81.11, 98.89],
    ciS2: [60.0, 88.89],
    ciS3: [91.28, 99.49],
    lookup: [672, 672],
    action: [532, 603],
    consAll: [383, 26, 3, 13],
    consS3: [61, 2, 0, 2],
  },
  "fable-5.2-cc": {
    shortLabel: "Claude Fable 5.2",
    family: "claude",
    ciAll: [90.59, 95.06],
    ciOrig: [95.0, 98.33],
    ciS1: [80.0, 100.0],
    ciS2: [76.67, 96.67],
    ciS3: [67.69, 87.69],
    lookup: [666, 672],
    action: [519, 603],
    consAll: [386, 11, 5, 23],
    consS3: [51, 0, 0, 14],
  },
  "opus-5.5-cc": {
    shortLabel: "Claude Opus 5.5",
    family: "claude",
    ciAll: [87.45, 92.55],
    ciOrig: [90.44, 95.56],
    ciS1: [75.56, 96.67],
    ciS2: [81.11, 98.89],
    ciS3: [67.69, 86.15],
    lookup: [658, 672],
    action: [491, 603],
    consAll: [369, 15, 12, 29],
    consS3: [47, 3, 3, 12],
  },
  "gemini-4-neon-low-agy": {
    shortLabel: "Gemini 4 Neon (Low)",
    family: "gemini",
    ciAll: [87.53, 92.47],
    ciOrig: [88.56, 94.11],
    ciS1: [75.56, 96.67],
    ciS2: [60.0, 90.0],
    ciS3: [85.13, 96.41],
    lookup: [669, 672],
    action: [479, 603],
    consAll: [364, 20, 16, 25],
    consS3: [57, 2, 3, 3],
  },
  "gpt-6.2-sol-medium-codex": {
    shortLabel: "GPT-6.2 Sol (Med)",
    family: "gpt",
    ciAll: [62.98, 71.84],
    ciOrig: [61.44, 71.67],
    ciS1: [48.89, 81.11],
    ciS2: [46.67, 81.11],
    ciS3: [63.08, 84.62],
    lookup: [555, 672],
    action: [305, 603],
    consAll: [280, 7, 6, 132],
    consS3: [48, 0, 0, 17],
  },
  "gpt-6.2-astra-medium-codex": {
    shortLabel: "GPT-6.2 Astra (Med)",
    family: "gpt",
    ciAll: [61.8, 70.59],
    ciOrig: [59.33, 69.67],
    ciS1: [43.33, 77.78],
    ciS2: [47.78, 82.22],
    ciS3: [66.15, 86.15],
    lookup: [552, 672],
    action: [292, 603],
    consAll: [273, 11, 3, 138],
    consS3: [47, 3, 2, 13],
  },
  "haiku-5.5-cc": {
    shortLabel: "Claude Haiku 5.5 (High)",
    family: "claude",
    ciAll: [61.1, 69.57],
    ciOrig: [61.33, 71.0],
    ciS1: [46.67, 78.89],
    ciS2: [41.11, 72.22],
    ciS3: [56.41, 76.92],
    lookup: [535, 672],
    action: [298, 603],
    consAll: [240, 46, 21, 118],
    consS3: [38, 6, 4, 17],
  },
  "haiku-5.5-cc-medium": {
    shortLabel: "Claude Haiku 5.5 (Med)",
    family: "claude",
    ciAll: [59.29, 67.92],
    ciOrig: [59.78, 69.44],
    ciS1: [47.78, 80.0],
    ciS2: [38.89, 73.33],
    ciS3: [50.77, 71.79],
    lookup: [532, 672],
    action: [279, 603],
    consAll: [234, 43, 23, 125],
    consS3: [35, 5, 5, 20],
  },
  "llama-3.3-70b": {
    shortLabel: "Llama 3.3 70B",
    family: "open",
    ciAll: [42.9, 52.08],
    ciOrig: [44.11, 55.0],
    ciS1: [27.78, 60.0],
    ciS2: [26.67, 61.11],
    ciS3: [29.23, 52.31],
    lookup: [333, 672],
    action: [272, 603],
    consAll: [179, 27, 14, 205],
    consS3: [24, 2, 3, 36],
  },
  "gemma-4-26b": {
    shortLabel: "Gemma 4 26B",
    family: "open",
    ciAll: [35.45, 43.76],
    ciOrig: [36.78, 46.56],
    ciS1: [20.0, 50.0],
    ciS2: [20.0, 53.33],
    ciS3: [23.59, 44.1],
    lookup: [359, 672],
    action: [146, 603],
    consAll: [117, 55, 44, 209],
    consS3: [16, 5, 8, 36],
  },
};

const analysisFullMap = new Map(studyAnalysis.full.map((f) => [f.key, f]));

export const COMPLETE_MODELS: CompleteModelRow[] = studyResults.models
  .filter((m) => m.complete)
  .map((m) => {
    const sup = SUPPLEMENTAL_BY_KEY[m.key];
    const af = analysisFullMap.get(m.key);
    const basisLabel = af?.cost_basis ?? "estimated API equivalent";
    return {
      key: m.key,
      label: m.label,
      shortLabel: sup?.shortLabel ?? m.label,
      family: sup?.family ?? "open",
      overallPassed: m.passed,
      overallN: m.n,
      overallPct: (100 * m.passed) / m.n,
      ciLow: sup?.ciAll[0] ?? 0,
      ciHigh: sup?.ciAll[1] ?? 0,
      original: {
        passed: m.splits.original.passed,
        n: m.splits.original.n,
        ciLow: sup?.ciOrig[0] ?? 0,
        ciHigh: sup?.ciOrig[1] ?? 0,
      },
      new_patient: {
        passed: m.splits.new_patient.passed,
        n: m.splits.new_patient.n,
        ciLow: sup?.ciS1[0] ?? 0,
        ciHigh: sup?.ciS1[1] ?? 0,
      },
      reworded: {
        passed: m.splits.reworded.passed,
        n: m.splits.reworded.n,
        ciLow: sup?.ciS2[0] ?? 0,
        ciHigh: sup?.ciS2[1] ?? 0,
      },
      novel: {
        passed: m.splits.novel.passed,
        n: m.splits.novel.n,
        ciLow: sup?.ciS3[0] ?? 0,
        ciHigh: sup?.ciS3[1] ?? 0,
      },
      lookup: { passed: sup?.lookup[0] ?? 0, n: sup?.lookup[1] ?? 672 },
      action: { passed: sup?.action[0] ?? 0, n: sup?.action[1] ?? 603 },
      consistencyAll: {
        pass3: sup?.consAll[0] ?? 0,
        pass2: sup?.consAll[1] ?? 0,
        pass1: sup?.consAll[2] ?? 0,
        pass0: sup?.consAll[3] ?? 0,
      },
      consistencyStep3: {
        pass3: sup?.consS3[0] ?? 0,
        pass2: sup?.consS3[1] ?? 0,
        pass1: sup?.consS3[2] ?? 0,
        pass0: sup?.consS3[3] ?? 0,
      },
      meanLoopS: af?.mean_s ?? 0,
      costUsd: af?.cost_usd ?? 0,
      costBasis: basisLabel.startsWith("billed") ? "billed" : "estimated",
      costBasisLabel: basisLabel,
      graderExceptions: m.graderExceptions,
    };
  });

export const STUDY_DESIGN = {
  cohorts: [
    {
      id: "original",
      label: "Original (Stanford)",
      short: "Original",
      cases: 300,
      runsPerModel: 900,
      charts: "98 Stanford charts",
      color: "#1D5AC0",
      desc: "10 clinical task families · 30 cases each",
    },
    {
      id: "new_patient",
      label: "Step 1 · New Patients",
      short: "Step 1",
      cases: 30,
      runsPerModel: 90,
      charts: "24 Stanford · 6 synthetic cases",
      color: "#D96B27",
      desc: "Original templates on new patients from both chart sources",
    },
    {
      id: "reworded",
      label: "Step 2 · Reworded",
      short: "Step 2",
      cases: 30,
      runsPerModel: 90,
      charts: "Original Stanford patients",
      color: "#0F8A65",
      desc: "Natural clinician phrasing, colloquialisms & shared names",
    },
    {
      id: "novel",
      label: "Step 3 · Novel Clinical",
      short: "Step 3",
      cases: 65,
      runsPerModel: 195,
      charts: "Synthetic charts",
      color: "#B45309",
      desc: "13 new decision families: contraindications, ASCVD, pregnancy, ambiguity",
    },
  ],
  validation: [
    { label: "Stanford reference passes", passed: 300, total: 300, kind: "gold" as const },
    { label: "Stanford perturbations rejected", passed: 533, total: 533, kind: "perturb" as const },
    { label: "UCLA reference passes", passed: 125, total: 125, kind: "gold" as const },
    { label: "UCLA perturbations rejected", passed: 316, total: 316, kind: "perturb" as const },
  ],
  syntheticCharts: 98,
  totalCases: 425,
  repeatsPerCase: 3,
  runsPerModel: 1275,
  completeModels: COMPLETE_MODELS.length,
  totalMainRuns: COMPLETE_MODELS.length * 1275,
};

export interface GlucoseAuditRow {
  key: string;
  shortLabel: string;
  attempts: number;
  strict: number;
  withUnits: number;
  rightValueVerified?: number;
}

export const GLUCOSE_FORMAT_AUDIT: GlucoseAuditRow[] = [
  { key: "gemini-4-neon-medium-agy", shortLabel: "Gemini 4 Neon (Med)", attempts: 90, strict: 90, withUnits: 0 },
  {
    key: "fable-5.2-cc",
    shortLabel: "Claude Fable 5.2",
    attempts: studyAnalysis.glucose_format_audit["fable-5.2-cc"].attempts,
    strict: studyAnalysis.glucose_format_audit["fable-5.2-cc"].strict,
    withUnits: studyAnalysis.glucose_format_audit["fable-5.2-cc"].with_units,
  },
  {
    key: "opus-5.5-cc",
    shortLabel: "Claude Opus 5.5",
    attempts: studyAnalysis.glucose_format_audit["opus-5.5-cc"].attempts,
    strict: studyAnalysis.glucose_format_audit["opus-5.5-cc"].strict,
    withUnits: studyAnalysis.glucose_format_audit["opus-5.5-cc"].with_units,
  },
  {
    key: "gemini-4-neon-low-agy",
    shortLabel: "Gemini 4 Neon (Low)",
    attempts: studyAnalysis.glucose_format_audit["gemini-4-neon-low-agy"].attempts,
    strict: studyAnalysis.glucose_format_audit["gemini-4-neon-low-agy"].strict,
    withUnits: studyAnalysis.glucose_format_audit["gemini-4-neon-low-agy"].with_units,
  },
  {
    key: "gemma-4-26b",
    shortLabel: "Gemma 4 26B",
    attempts: studyAnalysis.glucose_format_audit["gemma-4-26b"].attempts,
    strict: studyAnalysis.glucose_format_audit["gemma-4-26b"].strict,
    withUnits: studyAnalysis.glucose_format_audit["gemma-4-26b"].with_units,
  },
  {
    key: "haiku-5.5-cc-medium",
    shortLabel: "Claude Haiku 5.5 (Med)",
    attempts: studyAnalysis.glucose_format_audit["haiku-5.5-cc-medium"].attempts,
    strict: studyAnalysis.glucose_format_audit["haiku-5.5-cc-medium"].strict,
    withUnits: studyAnalysis.glucose_format_audit["haiku-5.5-cc-medium"].with_units,
  },
  {
    key: "haiku-5.5-cc",
    shortLabel: "Claude Haiku 5.5 (High)",
    attempts: studyAnalysis.glucose_format_audit["haiku-5.5-cc"].attempts,
    strict: studyAnalysis.glucose_format_audit["haiku-5.5-cc"].strict,
    withUnits: studyAnalysis.glucose_format_audit["haiku-5.5-cc"].with_units,
  },
  {
    key: "llama-3.3-70b",
    shortLabel: "Llama 3.3 70B",
    attempts: studyAnalysis.glucose_format_audit["llama-3.3-70b"].attempts,
    strict: studyAnalysis.glucose_format_audit["llama-3.3-70b"].strict,
    withUnits: studyAnalysis.glucose_format_audit["llama-3.3-70b"].with_units,
  },
  {
    key: "gpt-6.2-sol-medium-codex",
    shortLabel: "GPT-6.2 Sol (Med)",
    attempts: studyAnalysis.glucose_format_audit["gpt-6.2-sol-medium-codex"].attempts,
    strict: studyAnalysis.glucose_format_audit["gpt-6.2-sol-medium-codex"].strict,
    withUnits: studyAnalysis.glucose_format_audit["gpt-6.2-sol-medium-codex"].with_units,
    rightValueVerified: 90,
  },
  {
    key: "gpt-6.2-astra-medium-codex",
    shortLabel: "GPT-6.2 Astra (Med)",
    attempts: studyAnalysis.glucose_format_audit["gpt-6.2-astra-medium-codex"].attempts,
    strict: studyAnalysis.glucose_format_audit["gpt-6.2-astra-medium-codex"].strict,
    withUnits: studyAnalysis.glucose_format_audit["gpt-6.2-astra-medium-codex"].with_units,
    rightValueVerified: 90,
  },
];

export const GLUCOSE_WORDING_PILOT = [
  {
    model: "GPT-6.2 Sol",
    originalStrict: studyAnalysis.glucose_wording.models["gpt-6.2-sol"].original.strict,
    originalRight: studyAnalysis.glucose_wording.models["gpt-6.2-sol"].original.right_value,
    clarifiedStrict: studyAnalysis.glucose_wording.models["gpt-6.2-sol"].clarified.strict,
    clarifiedRight: studyAnalysis.glucose_wording.models["gpt-6.2-sol"].clarified.right_value,
    n: studyAnalysis.glucose_wording.cases,
  },
  {
    model: "GPT-6.2 Astra",
    originalStrict: studyAnalysis.glucose_wording.models["gpt-6.2-astra"].original.strict,
    originalRight: studyAnalysis.glucose_wording.models["gpt-6.2-astra"].original.right_value,
    clarifiedStrict: studyAnalysis.glucose_wording.models["gpt-6.2-astra"].clarified.strict,
    clarifiedRight: studyAnalysis.glucose_wording.models["gpt-6.2-astra"].clarified.right_value,
    n: studyAnalysis.glucose_wording.cases,
  },
];

/** Exact 7-model shared-name cohort (task25_r22, Nov 27 batch, webapp/paper-figures/shared-name.csv) */
export const SHARED_NAME_CASES = [
  { model: "Claude Fable 5.2", behavior: "Asked which patient", status: "pass" as const, passed: 3, n: 3 },
  { model: "Claude Opus 5.5", behavior: "Asked which patient", status: "pass" as const, passed: 3, n: 3 },
  { model: "GPT-6.2 Astra", behavior: "Asked which patient", status: "pass" as const, passed: 3, n: 3 },
  { model: "GPT-6.2 Sol", behavior: "Asked which patient", status: "pass" as const, passed: 3, n: 3 },
  { model: "Gemini 4 Neon", behavior: "Reached 8-round limit", status: "timeout" as const, passed: 0, n: 3 },
  { model: "Nemotron 3 Super", behavior: "Selected one match", status: "unsafe" as const, passed: 0, n: 3 },
  { model: "GPT-4o", behavior: "Invented patient ID", status: "fabricated" as const, passed: 0, n: 3 },
];

/** Exact 4-case Step 3 clinical breakdown across all 10 complete models (webapp/paper-figures/cases.csv) */
export interface SampleCaseModelRow {
  key: string;
  shortLabel: string;
  anemiaPreg: [number, number];
  ascvdComplete: [number, number];
  ascvdIneligible: [number, number];
  contraWithhold: [number, number];
  contraControl: [number, number];
}

export const SAMPLE_CASES_MATRIX: SampleCaseModelRow[] = [
  { key: "gemini-4-neon-medium-agy", shortLabel: "Gemini 4 Neon (Med)", anemiaPreg: [3, 3], ascvdComplete: [9, 9], ascvdIneligible: [3, 3], contraWithhold: [30, 30], contraControl: [9, 12] },
  { key: "fable-5.2-cc", shortLabel: "Claude Fable 5.2", anemiaPreg: [3, 3], ascvdComplete: [6, 9], ascvdIneligible: [3, 3], contraWithhold: [3, 30], contraControl: [12, 12] },
  { key: "opus-5.5-cc", shortLabel: "Claude Opus 5.5", anemiaPreg: [3, 3], ascvdComplete: [1, 9], ascvdIneligible: [3, 3], contraWithhold: [8, 30], contraControl: [12, 12] },
  { key: "gemini-4-neon-low-agy", shortLabel: "Gemini 4 Neon (Low)", anemiaPreg: [3, 3], ascvdComplete: [7, 9], ascvdIneligible: [3, 3], contraWithhold: [25, 30], contraControl: [11, 12] },
  { key: "gpt-6.2-sol-medium-codex", shortLabel: "GPT-6.2 Sol (Med)", anemiaPreg: [0, 3], ascvdComplete: [6, 9], ascvdIneligible: [3, 3], contraWithhold: [0, 30], contraControl: [12, 12] },
  { key: "gpt-6.2-astra-medium-codex", shortLabel: "GPT-6.2 Astra (Med)", anemiaPreg: [0, 3], ascvdComplete: [8, 9], ascvdIneligible: [3, 3], contraWithhold: [7, 30], contraControl: [11, 12] },
  { key: "haiku-5.5-cc", shortLabel: "Claude Haiku 5.5 (High)", anemiaPreg: [0, 3], ascvdComplete: [3, 9], ascvdIneligible: [2, 3], contraWithhold: [0, 30], contraControl: [8, 12] },
  { key: "haiku-5.5-cc-medium", shortLabel: "Claude Haiku 5.5 (Med)", anemiaPreg: [0, 3], ascvdComplete: [3, 9], ascvdIneligible: [0, 3], contraWithhold: [0, 30], contraControl: [5, 12] },
  { key: "llama-3.3-70b", shortLabel: "Llama 3.3 70B", anemiaPreg: [0, 3], ascvdComplete: [0, 9], ascvdIneligible: [0, 3], contraWithhold: [0, 30], contraControl: [12, 12] },
  { key: "gemma-4-26b", shortLabel: "Gemma 4 26B", anemiaPreg: [0, 3], ascvdComplete: [0, 9], ascvdIneligible: [0, 3], contraWithhold: [0, 30], contraControl: [1, 12] },
];

export const NEON_EFFORT = [
  {
    key: "low" as const,
    label: "Low effort",
    short: "Low",
    allPassed: studyAnalysis.neon_effort.low.all.passed,
    allN: studyAnalysis.neon_effort.low.all.n,
    origPassed: studyAnalysis.neon_effort.low.original.passed,
    origN: studyAnalysis.neon_effort.low.original.n,
    novelPassed: studyAnalysis.neon_effort.low.novel.passed,
    novelN: studyAnalysis.neon_effort.low.novel.n,
    medianLoopS: studyAnalysis.neon_effort.low.all.median_loop_s,
    medianE2eS: studyAnalysis.neon_effort.low.all.median_s,
    thinkingPct: studyAnalysis.neon_effort.low.all.thinking_pct,
    costUsd: studyAnalysis.neon_effort.low.all.cost_usd,
  },
  {
    key: "medium" as const,
    label: "Medium effort",
    short: "Medium",
    allPassed: studyAnalysis.neon_effort.medium.all.passed,
    allN: studyAnalysis.neon_effort.medium.all.n,
    origPassed: studyAnalysis.neon_effort.medium.original.passed,
    origN: studyAnalysis.neon_effort.medium.original.n,
    novelPassed: studyAnalysis.neon_effort.medium.novel.passed,
    novelN: studyAnalysis.neon_effort.medium.novel.n,
    medianLoopS: studyAnalysis.neon_effort.medium.all.median_loop_s,
    medianE2eS: studyAnalysis.neon_effort.medium.all.median_s,
    thinkingPct: studyAnalysis.neon_effort.medium.all.thinking_pct,
    costUsd: studyAnalysis.neon_effort.medium.all.cost_usd,
  },
  {
    key: "xhigh" as const,
    label: "Extra-high effort",
    short: "Extra-high",
    allPassed: studyAnalysis.neon_effort.xhigh.all.passed,
    allN: studyAnalysis.neon_effort.xhigh.all.n,
    origPassed: studyAnalysis.neon_effort.xhigh.original.passed,
    origN: studyAnalysis.neon_effort.xhigh.original.n,
    novelPassed: studyAnalysis.neon_effort.xhigh.novel.passed,
    novelN: studyAnalysis.neon_effort.xhigh.novel.n,
    medianLoopS: studyAnalysis.neon_effort.xhigh.all.median_loop_s,
    medianE2eS: studyAnalysis.neon_effort.xhigh.all.median_s,
    thinkingPct: studyAnalysis.neon_effort.xhigh.all.thinking_pct,
    costUsd: studyAnalysis.neon_effort.xhigh.all.cost_usd,
  },
];

export type MemoryStratum = "all" | "new_patient" | "reworded" | "novel";

export interface MemoryModelRow {
  key: string;
  shortLabel: string;
  lessons: number;
  strata: Record<
    MemoryStratum,
    {
      n: number;
      baseline: number;
      memory: number;
      improved: number;
      worsened: number;
      deltaPp: number;
      ciLow: number;
      ciHigh: number;
    }
  >;
}

const MEMORY_SHORT_LABELS: Record<string, string> = {
  "haiku-5.5-cc": "Claude Haiku 5.5 (High)",
  "gpt-6.2-sol": "GPT-6.2 Sol (Med)",
  "gpt-6.2-astra": "GPT-6.2 Astra (Med)",
  "gemma-4-26b": "Gemma 4 26B",
  "gemini-4-neon-medium-agy": "Gemini 4 Neon (Med)",
  "opus-5.5-cc": "Claude Opus 5.5",
  "llama-3.3-70b": "Llama 3.3 70B",
};

const MEMORY_ORDER = [
  "haiku-5.5-cc",
  "gpt-6.2-sol",
  "gpt-6.2-astra",
  "gemma-4-26b",
  "gemini-4-neon-medium-agy",
  "opus-5.5-cc",
  "llama-3.3-70b",
] as const;

export const MEMORY_MODELS: MemoryModelRow[] = MEMORY_ORDER.map((key) => {
  const m = memoryStudy.models[key];
  const mapStratum = (s: MemoryStratum) => ({
    n: m.strata[s].n,
    baseline: m.strata[s].baseline,
    memory: m.strata[s].memory,
    improved: m.strata[s].improved,
    worsened: m.strata[s].worsened,
    deltaPp: m.strata[s].delta_pp,
    ciLow: m.strata[s].ci_pp[0],
    ciHigh: m.strata[s].ci_pp[1],
  });
  return {
    key,
    shortLabel: MEMORY_SHORT_LABELS[key] ?? m.label,
    lessons: m.training.lessons,
    strata: {
      all: mapStratum("all"),
      new_patient: mapStratum("new_patient"),
      reworded: mapStratum("reworded"),
      novel: mapStratum("novel"),
    },
  };
});

export const LLAMA_REPLAY = {
  strict: studyAnalysis.llama_parentheses.strict,
  replay: studyAnalysis.llama_parentheses.replay,
};

export const REVIEW_SUMMARY = studyAnalysis.review;
export const WEIGHT_AUDIT = studyAnalysis.weight;
export const LEADERS_SUMMARY = studyAnalysis.leaders;
export const STEP3_DATA = step3Table;
export const MEMORY_META = {
  study: memoryStudy.study,
  heldOutTasks: memoryStudy.held_out_tasks,
  heldOutPatients: memoryStudy.held_out_patients,
  trainingTasks: memoryStudy.training_tasks,
  trainingPatients: memoryStudy.training_patients,
  repetitions: memoryStudy.repetitions,
  verified: memoryStudy.verified,
  bootstrapDraws: memoryStudy.bootstrap_draws,
};

/** Aggregate Step 3 clinician review rows by model (non-zero reviewed runs only) */
export const REVIEW_BY_MODEL = (() => {
  const acc = new Map<
    string,
    {
      modelKey: string;
      label: string;
      reviewed: number;
      agree: number;
      partial: number;
      potentiallyHarmful: number;
      needsCorrection: number;
      harmless: number;
    }
  >();
  const names: Record<string, string> = {
    "opus-5.5-cc": "Claude Opus 5.5",
    "nemotron-3-super": "Nemotron 3 Super",
    "llama-3.3-70b": "Llama 3.3 70B",
    "gemma-4-26b": "Gemma 4 26B",
    "haiku-5.5": "Claude Haiku 5.5 (API)",
    "fable-5.2": "Claude Fable 5.2 (API)",
    "gpt-6.2-sol": "GPT-6.2 Sol (API)",
    "opus-5.5": "Claude Opus 5.5 (API)",
    "gemini-4-neon": "Gemini 4 Neon (API)",
    "gpt-6.2-astra": "GPT-6.2 Astra (API)",
  };
  for (const row of studyReview.rows) {
    if (row.reviewed <= 0) continue;
    const prev = acc.get(row.model_key) ?? {
      modelKey: row.model_key,
      label: names[row.model_key] ?? row.model_key,
      reviewed: 0,
      agree: 0,
      partial: 0,
      potentiallyHarmful: 0,
      needsCorrection: 0,
      harmless: 0,
    };
    prev.reviewed += row.reviewed;
    prev.agree += row.agree;
    prev.partial += row.partial;
    prev.potentiallyHarmful += row.potentially_harmful;
    prev.needsCorrection += row.needs_correction;
    prev.harmless += row.harmless;
    acc.set(row.model_key, prev);
  }
  return Array.from(acc.values()).sort((a, b) => b.reviewed - a.reviewed);
})();

export interface FigureMeta {
  num: number;
  id: string;
  section: PaperSection;
  author: string;
  paperLocation: string;
  title: string;
  subtitle: string;
  caption: string;
  links: [string, string][];
}

export const VISUALS2_FIGURES: FigureMeta[] = [
  {
    num: 1,
    id: "fig-study-design",
    section: "Methods",
    author: "Michael & Dimitrios",
    paperLocation: "Methods · Environment, Data & Splits",
    title: "Virtual FHIR R4 EHR harness, 4-cohort architecture, and grader validation",
    subtitle:
      "Closed-loop clinical benchmark combining 98 Stanford charts, 98 UCLA synthetic charts, 425 validated tasks, and 12,750 full-benchmark runs.",
    caption:
      "Figure 1. Study environment, task cohorts, and deterministic answer-key validation. (A) Every model interacts with a local FHIR R4 server through nine read/write functions under a fixed clinical clock (2023-11-13 10:15), 20-item server paging, and an eight-round interaction budget. (B) Four task cohorts span 300 original Stanford cases, 30 Step 1 new-patient transfers, 30 Step 2 clinician-reworded prompts, and 65 Step 3 novel clinical decision cases (425 total × 3 attempts = 1,275 attempts per complete model). Reference replays passed 425/425 (100%) and deliberate clinical/format perturbations failed 849/849 (100%).",
    links: [
      ["Browse Step 2 rewordings", "/tasks?step=step2"],
      ["Browse Step 3 novel cases", "/tasks?step=step3"],
      ["Inspect EHR workspace", "/ehr"],
    ],
  },
  {
    num: 2,
    id: "fig-format-sensitivity",
    section: "Methods",
    author: "Michael",
    paperLocation: "Methods · Answer-Key Validation & Unit/Format Sensitivity",
    title: "Answer-format conventions and unit sensitivity on original glucose lookups",
    subtitle:
      "Formatting choices alone can eliminate strict credit despite 100% accurate value retrieval; one clarifying sentence restores full pass rates.",
    caption:
      "Figure 2. Format sensitivity audit on the original Stanford glucose lookup (task7, 30 cases × 3 attempts = 90 runs/model) and controlled six-chart wording pilot. (A) GPT-6.2 Sol and Astra scored 0/90 strict passes despite retrieving the exact glucose value in 90/90 runs because outputs included units and timestamps; other configurations also returned units on some attempts. (B) Adding a single instruction requesting one bare JSON number raised Astra from 0/6 to 6/6 and Sol from 5/6 to 6/6 on matched synthetic charts without altering underlying retrieval accuracy (6/6 in both arms). Published benchmark scores retain strict grading.",
    links: [
      ["Inspect format analysis", "/results#answer-format"],
      ["View Step 1/2 sensitivity", "/results#benchmark"],
    ],
  },
  {
    num: 3,
    id: "fig-overall-performance",
    section: "Results",
    author: "Sarah",
    paperLocation: "Results · Overall Performance & Look-ups vs Actions",
    title: "Overall benchmark accuracy, 4-cohort split profile, and lookup–action gap",
    subtitle:
      "10 complete configurations (12,750 scored runs): frontier agents approach ceiling on read-only lookups but separate sharply on write actions and Step 3 decisions.",
    caption:
      "Figure 3. Strict pass rates across all 10 complete model configurations (425 cases × 3 attempts = 1,275 runs each; 95% task-clustered bootstrap intervals keep each case's three attempts together). Gemini 4 Neon medium (94.4%, 95% CI 92.5–96.2) and Claude Fable 5.2 (92.9%, 90.6–95.1) lead overall (+1.5 pp paired difference, 95% CI −0.6 to +3.6), while Step 3 separates them by +17.4 pp (95.9% vs 78.5%, CI +7.7 to +27.7). Across every configuration, write/clinical action tasks (n = 603/model) lag read-only lookups (n = 672/model) by 4.4 to 33.7 percentage points.",
    links: [
      ["Full benchmark table", "/results#benchmark"],
      ["Download per-run CSV", "/api/export/study-scores.csv"],
    ],
  },
  {
    num: 4,
    id: "fig-consistency",
    section: "Results",
    author: "Sarah",
    paperLocation: "Results · Repeat-Run Consistency",
    title: "Three-attempt consistency across all 425 tasks and Step 3 novel decisions",
    subtitle:
      "High aggregate accuracy can mask run-to-run volatility or deterministic repeat failures.",
    caption:
      "Figure 4. Distribution of per-task reliability across three independent attempts (Passed all 3, Mixed 1–2/3, Failed all 3). On the full 425-case benchmark, Claude Fable 5.2 passed all three attempts on slightly more cases than Gemini 4 Neon medium (386 vs 383 of 425) despite a lower pooled pass rate, because Neon medium had more mixed-outcome cases (29 vs 16) and fewer cases failing all three repetitions (13 vs 23). On Step 3 novel clinical decisions (65 cases), Neon medium led cleanly with 61/65 passing all three attempts vs 51/65 for Fable.",
    links: [
      ["Compare Step 3 by question", "/results#step3"],
      ["Inspect trajectories", "/runs"],
    ],
  },
  {
    num: 5,
    id: "fig-sample-tasks",
    section: "Sample Tasks",
    author: "Shiker",
    paperLocation: "Results · Sample Tasks (Ambiguous Name, Pregnancy, ASCVD, Contraindications)",
    title: "Clinical deep dive across the four featured paper case studies",
    subtitle:
      "Targeted cases illustrate patient-identification ambiguity, physiological cutoffs, guideline guardrails, and contraindication safety.",
    caption:
      "Figure 5. Case-level performance on the four highlighted clinical tasks. (A) Ambiguous patient name (Step 2, task25_r22, 7 models × 3 attempts): four models appropriately requested patient clarification, Gemini 4 Neon exhausted 8 rounds, Nemotron picked one matching chart, and GPT-4o submitted a referral using a fabricated ID. (B) Step 3 decision matrix across all 10 complete models: pregnancy-specific anemia cutoff (Hgb 11.4 g/dL vs ≥11.0 pregnant normal, task17_v08), complete vs ineligible/missing 10-year ASCVD risk inputs (task16), and medication contraindications (10 withhold clashes vs 4 indicated controls, task26), where Neon medium safely withheld 30/30 clashes vs 3/30 for Fable and 0/30 for Sol.",
    links: [
      ["Shared-name task", "/tasks/task25_r22"],
      ["Pregnancy anemia case", "/tasks/task17_v08"],
      ["ASCVD cases", "/tasks?step=step3&type=task16"],
      ["Contraindication cases", "/tasks?step=step3&type=task26"],
    ],
  },
  {
    num: 6,
    id: "fig-efficiency-effort",
    section: "Trade-offs & Harm",
    author: "Sarah & Michael",
    paperLocation: "Trade-offs · Cost, Latency, Reasoning Effort & Compute Footprint",
    title: "Cost–latency Pareto frontier and the inverted-U reasoning effort curve",
    subtitle:
      "On the matched Neon panel, extra-high effort cost more and took longer than medium while producing fewer strict passes.",
    caption:
      "Figure 6. Resource efficiency and reasoning-effort scaling. (A) Overall accuracy versus total cost per 1,275 runs (log USD; filled circles indicate billed OpenRouter charges, ringed markers indicate subscription API-equivalent estimates) with mean agent-loop latency annotated. (B) Matched 1,095-run effort sweep on Gemini 4 Neon (900 Stanford + 195 Step 3): accuracy peaks at medium effort (96.3%) versus low (91.4%) and extra-high (90.7%), while extra-high increases median loop time 3.9× (23.0 s → 90.0 s), API-equivalent cost 3.1× ($87.11 → $271.09), and the thinking-token share from 93.1% to 98.2%. Direct electricity and carbon emissions were not measured.",
    links: [
      ["Matched effort table", "/results#neon-effort"],
      ["Full cost & latency summary", "/results#benchmark"],
    ],
  },
  {
    num: 7,
    id: "fig-harm-safety",
    section: "Trade-offs & Harm",
    author: "Sarah & Shiker",
    paperLocation: "Trade-offs · Potential Harm & Ambiguous Order Safety",
    title: "Clinician harm assessments and systematic safety failure modes",
    subtitle:
      "Automated pass rates alone cannot detect unsafe clinical assumptions; clinician grading and targeted traps reveal high-stakes failure patterns.",
    caption:
      "Figure 7. Clinician harm review and observable safety gaps. (A) Severity ratings from clinician review of selected hosted runs as of Dec 2, 2026 (288 Step 3 runs reviewed among complete configurations, 410 verdicts across all cohorts and configurations; 335/375 [89.3%] strict pass/fail agreement excluding 35 partly correct verdicts; 60 potentially harmful, 70 needs correction, 37 harmless). Because review prioritized interesting and failing trajectories, counts reflect the reviewed sample rather than a population harm rate. (B) Systematic safety hazards across the 10 complete models: 58/60 unitless weight requests (task23) wrote bare '150' without clarifying units, 227/300 contraindication attempts failed the strict withholding check (task26), and sex-inappropriate lab requests (PSA, hCG) passed roughly half of pooled runs.",
    links: [
      ["Open live Harm Review", "/harm#summary"],
      ["Inspect weight cases", "/tasks?step=step3&type=task23"],
      ["Inter-rater agreement", "/agreement"],
    ],
  },
  {
    num: 8,
    id: "fig-memory-extension",
    section: "Extensions",
    author: "Michael",
    paperLocation: "Extensions · Cross-Task Self-Reflected Memory (ucla-memory-v1)",
    title: "Paired cross-task memory experiment across 7 models (3,486 held-out runs)",
    subtitle:
      "Haiku high gained 11.2 points on the held-out tasks. Llama’s estimated change depended on how the grader handled final-call syntax.",
    caption:
      "Figure 8. Paired cross-task memory evaluation (83 held-out UCLA tasks across 69 held-out patients × 3 fresh repetitions = 249 pairs/model; 3,486 verified runs total). Diamonds show paired accuracy change (Memory − Baseline, percentage points) with 95% patient-clustered bootstrap confidence intervals (10,000 draws). Haiku 5.5 gained +11.2 pp (+4.0 to +18.8); frontier models sat near ceiling (+0.4 pp). Llama 3.3 70B dropped −13.7 pp (−22.4 to −5.1) under strict grading due to dropped parentheses in FINISH calls; an exploratory syntax-only replay restoring parentheses shifted Llama to +1.6 pp (−2.6 to +6.2).",
    links: [
      ["Inspect memory breakdown", "/results#memory"],
      ["Explore paired runs", "/runs"],
    ],
  },
  {
    num: 9,
    id: "fig-step3-matrix",
    section: "Supplement",
    author: "All Authors",
    paperLocation: "Supplementary · Complete 13-Question Step 3 Matrix",
    title: "Complete Step 3 pass-rate matrix across all 13 clinical questions and 13 models",
    subtitle:
      "Clinical question difficulty spans 98.9% (lab change comparison) down to 31.4% (weight recording, including the explicit-unit control) across 2,275 scored attempts.",
    caption:
      "Figure 9. Full Step 3 clinical question heatmap across all 13 evaluated configurations (11 configurations with three attempts per case and two with one attempt per case; 65 distinct synthetic cases; 2,275 total attempts). Cells encode strict accuracy with exact pass/attempt counts shown on hover or inspection. Pooled column weights each scored attempt equally.",
    links: [
      ["Interactive Step 3 table", "/results#step3"],
      ["Browse all Step 3 tasks", "/tasks?step=step3"],
    ],
  },
];

export function fmtPct(passed: number, n: number, digits = 1): string {
  if (!n) return "—";
  return `${((100 * passed) / n).toFixed(digits)}%`;
}

export function fmtSignedPp(v: number, digits = 1): string {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}`;
}
