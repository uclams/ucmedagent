import "server-only";
import { q } from "@/lib/db";

export type Run = {
  id: string; source: string; model_key: string; model: string | null; task_id: string; run: number; split: string | null;
  evidence: "replay" | "synthetic_replay" | "score_only"; status: string; correct: boolean; result: string | null; grader_log: string | null; prompt_tokens: number;
  completion_tokens: number; cost_usd: number; n_steps: number; wall_s: number; expected: Expected | null; model_params: unknown;
};
export type Expected = { finish: unknown[]; posts: [string, Record<string, unknown>][]; case_class: string; note: string };
export type Step = {
  idx: number; round: number; action: string; model_output: string; url: string | null; payload: Record<string, unknown> | null;
  payload_error: string | null; env_response: string | null; env_truncated: boolean; env_bytes: number; fhir_ok: boolean | null;
  read_ids: string[]; prompt_tokens: number; completion_tokens: number; cost_usd: number; latency_s: number; model_error: string | null;
};
export type ChartRow = { resource: string; fhir_id: string; code: string | null; display: string | null; time: string | null; value_num: number | null; value_text: string | null; unit: string | null; category: string | null; status: string | null };

export async function getRun(id: string) {
  const [run] = await q<Run>(`SELECT * FROM runs WHERE id = $1`, [id]);
  if (!run) return null;
  const steps = await q<Step>(`SELECT * FROM steps WHERE run_id = $1 ORDER BY idx`, [id]);
  let expected = run.expected;
  if (!expected) {
    const [ref] = await q<{ expected: Expected }>(`SELECT expected FROM runs WHERE source = 'reference' AND task_id = $1 AND expected IS NOT NULL LIMIT 1`, [run.task_id]);
    expected = ref?.expected ?? null;
  }
  const [task] = await q<{ id: string; instruction: string; context: string; eval_mrn: string | null; split: string; kind: string }>(
    `SELECT id, instruction, context, eval_mrn, split, kind FROM tasks WHERE id = $1`, [run.task_id]);
  return { run, steps, expected, task };
}

/** Resolve "Resource/id" references returned by GETs into compact chart rows (or patient rows). */
export async function resolveReads(ids: string[], limit = 60) {
  const byType: Record<string, string[]> = {};
  for (const r of ids) {
    const [t, i] = r.split("/");
    (byType[t] ??= []).push(i);
  }
  const rows: ChartRow[] = [];
  for (const [t, list] of Object.entries(byType)) {
    if (t === "Patient") {
      const ps = await q<{ fhir_id: string; mrn: string; family: string; given: string; birth_date: string; gender: string }>(
        `SELECT fhir_id, mrn, family, given, birth_date::text, gender FROM patients WHERE fhir_id = ANY($1) LIMIT $2`, [list, limit]);
      rows.push(...ps.map((p) => ({ resource: "Patient", fhir_id: p.fhir_id, code: p.mrn, display: `${p.given} ${p.family}`, time: p.birth_date, value_num: null, value_text: p.gender, unit: null, category: null, status: null })));
    } else {
      rows.push(...(await q<ChartRow>(
        `SELECT resource, fhir_id, code, display, time::text, value_num, value_text, unit, category, status FROM chart_rows
          WHERE resource = $1 AND fhir_id = ANY($2) ORDER BY time DESC NULLS LAST LIMIT $3`, [t, list, limit])));
    }
  }
  return rows;
}
