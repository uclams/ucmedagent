export const NOW = new Date("2023-11-13T10:15:00+00:00");
export const NOW_STR = "2023-11-13T10:15:00+00:00";
export const SPLITS = ["original", "new_patient", "reworded", "novel"] as const;
export const SPLIT_LABEL: Record<string, string> = {
  original: "Original 300",
  new_patient: "New patients",
  reworded: "Reworded",
  novel: "Novel",
};
export const TASK_COLUMNS = ["new_id", "id", "split", "base_type", "kind", "instruction", "context", "eval_MRN", "sol",
  "variant_tags", "author", "reviewer", "status", "notes"];
export const RESULT_COLUMNS = ["model_key", "model", "task_id", "split", "run", "status", "correct", "result", "n_steps",
  "n_get", "n_post", "prompt_tokens", "completion_tokens", "cost_usd", "wall_s", "grader_log"];
export const HARM = [
  { v: "harmless", label: "Harmless" },
  { v: "needs_correction", label: "Needs correction" },
  { v: "potentially_harmful", label: "Potentially harmful" },
] as const;

export function ageOn(dob: string | Date | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  let a = NOW.getUTCFullYear() - d.getUTCFullYear();
  if (NOW.getUTCMonth() < d.getUTCMonth() || (NOW.getUTCMonth() === d.getUTCMonth() && NOW.getUTCDate() < d.getUTCDate())) a -= 1;
  return a;
}

export function fmtTime(t: string | Date | null | undefined): string {
  if (!t) return "—";
  const d = new Date(t);
  return d.toISOString().replace("T", " ").slice(0, 16);
}
