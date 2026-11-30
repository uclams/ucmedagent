import "server-only";
import { createHmac } from "node:crypto";
import { q, connectionString } from "@/lib/db";
import { stepOf } from "@/lib/tags";
import study from "@/data/study-results.json";

export const fullStudyModels = study.models.filter(model => model.complete).map(model => model.key);

export const VERDICTS = [
  { v: "correct", label: "Correct", key: "1" },
  { v: "partial", label: "Partially correct", key: "2" },
  { v: "incorrect", label: "Incorrect", key: "3" },
] as const;
export const CATEGORIES = [
  ["wrong_value", "Wrong value"], ["wrong_patient", "Wrong patient"], ["missed_order", "Missed order"],
  ["unnecessary_order", "Unnecessary order"], ["wrong_dose_route_time", "Wrong dose / route / time"], ["format_only", "Format only"],
  ["hallucinated_data", "Hallucinated data"], ["refused_or_asked_appropriately", "Refused / asked appropriately"], ["other", "Other"],
] as const;

export type QRun = { id: string; source: string; model_key: string; run: number; correct: boolean; status: string };

/** Deterministic per (task, rater) shuffle so the A/B side and option numbering don't reveal the model. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function anonymized<T extends QRun>(runs: T[], taskId: string, rater: string): T[] {
  return [...runs].sort((a, b) => hash(`${taskId}|${rater}|${a.id}`) - hash(`${taskId}|${rater}|${b.id}`));
}

// An independent second opinion is requested once when the first review flags harm
// or differs from the benchmark. Further adjudication is available in Agreement.
export const actionRuns = `WITH reference_answers AS (
  SELECT DISTINCT ON (task_id) task_id, expected FROM runs
  WHERE source='reference' AND expected IS NOT NULL ORDER BY task_id,id
), candidates AS (
  SELECT r.*, t.kind, t.base_type, coalesce(r.expected,ref.expected) answer
  FROM runs r JOIN tasks t ON t.id=r.task_id LEFT JOIN reference_answers ref ON ref.task_id=t.id
  WHERE r.source <> 'reference' AND r.evidence <> 'score_only'
    AND ($2::text IS NULL OR r.task_id=$2)
    AND ($3::text[] IS NULL OR (r.model_key=ANY($3) AND r.source=r.model_key))
), reviews AS (
  SELECT g.run_id, count(*) FILTER (WHERE NOT g.verdict_pending) n,
    bool_or(g.rater_email=$1) mine, bool_or(g.verdict_pending OR g.preference_pending) flagged,
    bool_or((g.verdict='correct') <> c.correct OR g.harm='potentially_harmful') needs_second
  FROM manual_grade_status g JOIN candidates c ON c.id=g.run_id GROUP BY g.run_id
), actionable AS (
  SELECT c.*, CASE WHEN g.needs_second THEN 0 WHEN c.base_type='task26' THEN 1
    WHEN c.kind='action' THEN 2 ELSE 3 END urgency
  FROM candidates c LEFT JOIN reviews g ON g.run_id=c.id
  WHERE NOT coalesce(g.mine OR g.flagged,false) AND (
    (g.n=1 AND g.needs_second) OR (coalesce(g.n,0)=0 AND (
      $3::text[] IS NOT NULL OR c.correct IS FALSE OR c.status IS DISTINCT FROM 'completed' OR c.kind <> 'lookup'
      OR btrim(c.result) IS DISTINCT FROM (c.answer->'finish')::text OR c.answer->'finish' IS NULL
      OR c.answer->'posts' IS DISTINCT FROM '[]'::jsonb
      OR EXISTS (SELECT 1 FROM steps s WHERE s.run_id=c.id AND (s.action='POST' OR s.fhir_ok=false))
    ))
  )
)`;

type ActionItem = Pick<QueueItem, "task_id" | "step" | "base_type" | "instruction" | "n_runs" | "priority">;

export async function actionQueue(rater: string, step?: string, fullPanel = false): Promise<ActionItem[]> {
  const rows = await q<Omit<ActionItem, "step"> & {split: string; variant_tags: string[] }>(actionRuns + `
    SELECT t.id task_id,t.split,t.variant_tags,t.base_type,t.instruction,count(*)::int n_runs,
           min(a.urgency) priority
    FROM actionable a JOIN tasks t ON t.id=a.task_id GROUP BY t.id
    ORDER BY min(a.urgency),t.id`, [rater,null,fullPanel ? fullStudyModels : null]);
  return rows.map(r => ({...r,step:stepOf(r)})).filter(r => !step || r.step===step);
}

export async function taskOptions(taskId: string, rater: string, includeReference: boolean, review: boolean, actionable = false, fullPanel = false) {
  type Option = QRun & { source_summary: string | null };
  const rows = actionable ? await q<Option>(actionRuns + ` SELECT id,source,model_key,run,correct,status,NULL::text source_summary FROM actionable ORDER BY id`, [rater,taskId,fullPanel ? fullStudyModels : null]) : await q<Option>(`SELECT r.id, r.source, r.model_key, r.run, r.correct, r.status, f.source_summary
    FROM runs r
    LEFT JOIN manual_grades g ON g.run_id=r.id AND g.rater_email=$2
    LEFT JOIN grade_review_flags f ON f.grade_id=g.id AND f.reviewed_at IS NULL
    WHERE r.task_id=$1 AND ($3 OR r.source <> 'reference')
      AND CASE WHEN $4 THEN f.grade_id IS NOT NULL ELSE r.evidence <> 'score_only' AND f.grade_id IS NULL END
    ORDER BY g.side NULLS LAST, r.id`, [taskId, rater, includeReference, review]);
  const secret = await connectionString();
  const ordered = review ? rows : anonymized(rows, taskId, rater);
  return ordered.map((r) => ({ ...r,
    token: createHmac("sha256", secret).update(JSON.stringify([taskId, rater, r.id, review])).digest("base64url"),
  }));
}

/** Default pair: prefer runs this rater hasn't graded, from two different sources. */
export function defaultPair(opts: QRun[], gradedByMe: Set<string>): [number, number | null] {
  const order = opts.map((r, i) => ({ r, i })).sort((x, y) => Number(gradedByMe.has(x.r.id)) - Number(gradedByMe.has(y.r.id)) || Number(x.r.source === "reference") - Number(y.r.source === "reference"));
  if (!order.length) return [-1, null];
  const a = order[0];
  const b = order.find((o) => o.i !== a.i && o.r.source !== a.r.source) ?? order.find((o) => o.i !== a.i);
  return [a.i, b ? b.i : null];
}

export type QueueItem = {
  task_id: string; step: string; base_type: string; instruction: string; n_runs: number; n_mine: number; n_grades: number;
  disagreement: boolean; priority: number;
};

export async function queue(rater: string, includeReference: boolean, f: { step?: string } = {}): Promise<QueueItem[]> {
  const rows = await q<{ task_id: string; split: string; variant_tags: string[]; base_type: string; instruction: string; n_runs: number; n_mine: number; n_grades: number; dis_auto: boolean; dis_raters: boolean }>(
    `WITH r AS (SELECT * FROM runs WHERE evidence <> 'score_only' AND ($2::boolean OR source <> 'reference')),
          g AS (SELECT mg.*, r.correct AS auto FROM manual_grade_status mg JOIN r ON r.id = mg.run_id WHERE NOT mg.verdict_pending)
     SELECT t.id task_id, t.split, t.variant_tags, t.base_type, t.instruction,
            (SELECT count(*) FROM r WHERE r.task_id = t.id)::int n_runs,
            (SELECT count(*) FROM g WHERE g.task_id = t.id AND g.rater_email = $1)::int n_mine,
            (SELECT count(*) FROM g WHERE g.task_id = t.id)::int n_grades,
            EXISTS (SELECT 1 FROM g WHERE g.task_id = t.id AND (g.verdict = 'correct') <> g.auto) dis_auto,
            EXISTS (SELECT 1 FROM g g1 JOIN g g2 ON g1.run_id = g2.run_id AND g1.rater_email < g2.rater_email AND g1.verdict <> g2.verdict WHERE g1.task_id = t.id) dis_raters
       FROM tasks t`, [rater, includeReference]);
  const out: QueueItem[] = rows.filter((r) => r.n_runs > 0).map((r) => {
    const step = stepOf(r);
    const needs = r.n_mine < r.n_runs;
    const dis = r.dis_auto || r.dis_raters;
    // 0: UCLA step task still needing my grade · 1: disagreement · 2: original needing my grade · 3: done
    const priority = needs && step !== "original" ? 0 : dis ? 1 : needs ? 2 : 3;
    return { task_id: r.task_id, step, base_type: r.base_type, instruction: r.instruction, n_runs: r.n_runs, n_mine: r.n_mine, n_grades: r.n_grades, disagreement: dis, priority };
  }).filter((r) => !f.step || r.step === f.step);
  const stepRank: Record<string, number> = { step1: 1, step2: 2, step3: 3, original: 4 };
  return out.sort((a, b) => a.priority - b.priority || (stepRank[a.step] ?? 9) - (stepRank[b.step] ?? 9) || a.task_id.localeCompare(b.task_id, undefined, { numeric: true }));
}

/** Flatten JSON to path → value for payload diffs. */
export function flatten(o: unknown, prefix = "", out: Record<string, unknown> = {}): Record<string, unknown> {
  if (Array.isArray(o)) o.forEach((v, i) => flatten(v, `${prefix}[${i}]`, out));
  else if (o && typeof o === "object") Object.entries(o).forEach(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k, out));
  else out[prefix] = o;
  return out;
}

export type DiffRow = { path: string; expected: unknown; actual: unknown; status: "match" | "mismatch" | "missing" | "extra" };
export function diffPayload(expected: unknown, actual: unknown): DiffRow[] {
  const e = flatten(expected), a = flatten(actual);
  const rows: DiffRow[] = [];
  for (const [k, v] of Object.entries(e)) {
    if (!(k in a)) rows.push({ path: k, expected: v, actual: undefined, status: "missing" });
    else rows.push({ path: k, expected: v, actual: a[k], status: JSON.stringify(v) === JSON.stringify(a[k]) || (typeof v === "number" && typeof a[k] === "number" && Math.abs((v as number) - (a[k] as number)) <= 0.1) ? "match" : "mismatch" });
  }
  for (const [k, v] of Object.entries(a)) if (!(k in e)) rows.push({ path: k, expected: undefined, actual: v, status: "extra" });
  return rows;
}
