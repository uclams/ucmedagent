/** UCLA task tags (variant_tags) → steps / variants / roles. */
export const STEPS = ["original", "step1", "step2", "step3"] as const;
export const STEP_LABEL: Record<string, string> = { original: "Original 300", step1: "Step 1 · new patients", step2: "Step 2 · reworded", step3: "Step 3 · novel" };
export const STEP_SHORT: Record<string, string> = { original: "Original", step1: "Step 1", step2: "Step 2", step3: "Step 3" };
export const VARIANTS = ["A_team", "B_abbrev", "C_identifier"] as const;
export const VARIANT_LABEL: Record<string, string> = { A_team: "A · team wording", B_abbrev: "B · abbreviations", C_identifier: "C · identifier change" };
export const ROLES = ["core", "control", "case", "extra"] as const;
export const ROLE_LABEL: Record<string, string> = { core: "core", control: "control", case: "case", extra: "extra" };
export const PTYPES = ["synthetic_patient", "real_patient"] as const;

export function stepOf(t: { split?: string | null; variant_tags?: string[] | null }): string {
  const v = t.variant_tags ?? [];
  return v.find((x) => /^step[123]$/.test(x)) ?? (t.split === "original" || !t.split ? "original" : t.split);
}
export const variantOf = (tags: string[] | null | undefined) => (tags ?? []).find((x) => (VARIANTS as readonly string[]).includes(x)) ?? null;
export const roleOf = (tags: string[] | null | undefined) => (tags ?? []).find((x) => (ROLES as readonly string[]).includes(x)) ?? null;

export type TaskFilter = { step?: string; variant?: string; role?: string; ptype?: string; type?: string; kind?: string };

/** SQL WHERE fragments for a tasks alias; pushes params. */
export function taskWhere(f: TaskFilter, alias: string, params: unknown[]): string[] {
  const w: string[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (f.step === "original") w.push(`${alias}.split = 'original'`);
  else if (f.step) w.push(`${p(f.step)} = ANY(${alias}.variant_tags)`);
  if (f.variant) w.push(`${p(f.variant)} = ANY(${alias}.variant_tags)`);
  if (f.role) w.push(`${p(f.role)} = ANY(${alias}.variant_tags)`);
  if (f.ptype === "synthetic_patient") w.push(`(${alias}.eval_mrn LIKE 'S9%' OR 'synthetic_patient' = ANY(${alias}.variant_tags))`);
  else if (f.ptype === "real_patient") w.push(`NOT (${alias}.eval_mrn LIKE 'S9%' OR 'synthetic_patient' = ANY(${alias}.variant_tags))`);
  if (f.type) w.push(`${alias}.base_type = ${p(f.type)}`);
  if (f.kind) w.push(`${alias}.kind = ${p(f.kind)}`);
  return w;
}

export const TASK_FILTER_FIELDS = [
  { name: "step", label: "Step", options: STEPS.map((s) => ({ v: s, label: STEP_LABEL[s] })) },
  { name: "variant", label: "Step 2 variant", options: VARIANTS.map((s) => ({ v: s, label: VARIANT_LABEL[s] })) },
  { name: "role", label: "Step 3 role", options: ROLES.map((s) => ({ v: s, label: s })) },
  { name: "ptype", label: "Patient", options: [{ v: "synthetic_patient", label: "Synthetic" }, { v: "real_patient", label: "Real" }] },
];
