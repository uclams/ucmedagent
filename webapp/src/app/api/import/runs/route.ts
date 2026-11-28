import { NextResponse, type NextRequest } from "next/server";
import { q, withClient } from "@/lib/db";
import { guard } from "@/lib/api";

export const dynamic = "force-dynamic";
const MAX = 50 * 1024 * 1024;
const MAX_ENV = 300_000;
const GET_PREFIX = "Here is the response from the GET request:\n";
const GET_SUFFIX = ". Please call FINISH if you have got answers for all the questions and finished all the requested tasks";

function readIds(env: string | null | undefined): string[] {
  if (!env || !env.startsWith(GET_PREFIX)) return [];
  let body = env.slice(GET_PREFIX.length);
  if (body.endsWith(GET_SUFFIX)) body = body.slice(0, -GET_SUFFIX.length);
  try {
    const b = JSON.parse(body);
    return (b.entry ?? []).filter((e: { resource?: unknown }) => e.resource).map((e: { resource: { resourceType: string; id: string } }) => `${e.resource.resourceType}/${e.resource.id}`);
  } catch { return []; }
}

class ManagedRunConflict extends Error {}

type Rec = { evidence?: string; task_id: string; run: number; status: string; correct: boolean; model_key?: string; model?: string; result?: string | null; grader_log?: string; split?: string; wall_s?: number; totals?: Record<string, number>; steps: Record<string, unknown>[]; expected?: unknown; model_params?: unknown };

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g instanceof NextResponse) return g;
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "file too large (50 MB max)" }, { status: 413 });
  const source = String(form.get("source") || file.name.replace(/\.jsonl$/i, "")).replace(/[^A-Za-z0-9._-]/g, "_");
  if (source === "reference") return NextResponse.json({ error: "'reference' is reserved" }, { status: 400 });
  const lines = (await file.text()).split("\n").filter((l) => l.trim());
  const errors: string[] = [];
  const recs: Rec[] = [];
  lines.forEach((l, i) => {
    try {
      const r = JSON.parse(l);
      const miss = ["task_id", "run", "status", "correct", "steps"].filter((k) => !(k in r));
      if (miss.length) errors.push(`line ${i + 1}: missing ${miss.join(", ")}`);
      else if (r.evidence === "score_only" && r.steps == null && r.result == null) recs.push({ ...r, steps: [] });
      else if (r.evidence === "score_only" && (r.result != null || r.steps?.length)) errors.push(`line ${i + 1}: score-only records must omit replay details`);
      else if (!Array.isArray(r.steps)) errors.push(`line ${i + 1}: steps must be a list`);
      else recs.push(r);
    } catch { errors.push(`line ${i + 1}: not valid JSON`); }
  });
  const known = new Set((await q<{ id: string }>(`SELECT id FROM tasks`)).map((r) => r.id));
  recs.forEach((r, i) => { if (!known.has(r.task_id)) errors.push(`record ${i + 1}: unknown task_id ${r.task_id}`); });
  if (errors.length) return NextResponse.json({ error: "validation failed", errors: errors.slice(0, 50), n_errors: errors.length }, { status: 422 });
  try {
    await withClient(async (client) => {
    await client.query("BEGIN");
    try {
    for (const r of recs) {
      const id = `${source}:${r.task_id}:${r.run}`;
      const t = r.totals ?? {};
      const evidence = r.evidence === "score_only" || (!r.steps.length && r.result == null && r.status === "completed") ? "score_only" : "replay";
      const inserted = await client.query(
        `INSERT INTO runs (id, source, model_key, model, task_id, run, split, status, correct, result, grader_log, prompt_tokens, completion_tokens, cost_usd, n_steps, wall_s, expected, model_params, finished_at, evidence)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,now(),$19)
         ON CONFLICT (id) DO UPDATE SET status=EXCLUDED.status, correct=EXCLUDED.correct, result=EXCLUDED.result, grader_log=EXCLUDED.grader_log,
           prompt_tokens=EXCLUDED.prompt_tokens, completion_tokens=EXCLUDED.completion_tokens, cost_usd=EXCLUDED.cost_usd, n_steps=EXCLUDED.n_steps, wall_s=EXCLUDED.wall_s, evidence=EXCLUDED.evidence
           WHERE runs.release_id IS NULL AND runs.evidence <> 'score_only'`,
        [id, source, r.model_key ?? source, r.model ?? null, r.task_id, r.run, r.split ?? null, r.status, !!r.correct, r.result ?? null, r.grader_log ?? null,
          t.prompt_tokens ?? 0, t.completion_tokens ?? 0, t.cost_usd ?? 0, r.steps.length, r.wall_s ?? 0,
          r.expected ? JSON.stringify(r.expected) : null, JSON.stringify(r.model_params ?? {}), evidence]);
      if (!inserted.rowCount) throw new ManagedRunConflict("This run belongs to a verified release or has withheld evidence. Use a distinct source for new runs.");
      await client.query(`DELETE FROM steps WHERE run_id = $1`, [id]);
      for (let i = 0; i < r.steps.length; i++) {
        const s = r.steps[i] as Record<string, unknown>;
        const env = (s.env_response as string | null) ?? null;
        const size = env ? Buffer.byteLength(env) : 0;
        await client.query(
          `INSERT INTO steps (run_id, idx, round, action, model_output, url, payload, payload_error, env_response, env_truncated, env_bytes, fhir_ok, read_ids, prompt_tokens, completion_tokens, cost_usd, latency_s, model_error)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
          [id, i, s.round ?? i, s.action ?? null, s.model_output ?? null, s.url ?? null, s.payload ? JSON.stringify(s.payload) : null, s.payload_error ?? null,
            env ? env.slice(0, MAX_ENV) : null, size > MAX_ENV, size, s.fhir_ok ?? null, (s.read_ids as string[]) ?? readIds(env),
            s.prompt_tokens ?? 0, s.completion_tokens ?? 0, s.cost_usd ?? 0, s.latency_s ?? 0, s.model_error ?? null]);
      }
    }
    await client.query(`INSERT INTO task_uploads (kind, filename, format, uploaded_by, n_rows, n_errors, committed) VALUES ('runs',$1,'jsonl',$2,$3,0,true)`, [file.name, g, recs.length]);
    await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    }
    });
    return NextResponse.json({ ok: true, source, n_runs: recs.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: e instanceof ManagedRunConflict ? 409 : 500 });
  }
}
