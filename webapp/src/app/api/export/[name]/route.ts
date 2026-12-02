import { harmSummary } from "@/lib/harm-summary";
import scores from "@/data/study-scores.json";
import memoryPairs from "@/data/memory-pairs.json";
import batch from "@/data/steps12.json";
import { NextResponse, type NextRequest } from "next/server";
import { stringify } from "csv-stringify/sync";
import { q } from "@/lib/db";
import { guard, download } from "@/lib/api";
import { tasksToCsv } from "@/lib/taskio";
import { RESULT_COLUMNS } from "@/lib/consts";
import { wilson } from "@/lib/stats";
import { directory, DIR_LABS } from "@/lib/directory";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const g = await guard();
  if (g instanceof NextResponse) return g;
  const { name } = await params;
  const sp = req.nextUrl.searchParams;
  const split = sp.get("split");
  const source = sp.get("source");

  if (name === "study-scores.csv") {
    return download(stringify(scores, { cast: { boolean: v => String(v) } }), name, "text/csv; charset=utf-8");
  }
  if (name === "memory-pairs.csv") {
    return download(stringify(memoryPairs, { cast: { boolean: v => String(v) } }), name, "text/csv; charset=utf-8");
  }
  if (name === "steps12.csv") {
    const rows = batch.models.map((m) => ({ release: batch.release, ...m,
      runs_per_step: batch.tasks_per_step * batch.repeats, runs_combined: 2 * batch.tasks_per_step * batch.repeats,
      tasks_per_step: batch.tasks_per_step, attempts_per_task: batch.repeats }));
    return download(stringify(rows, { header: true }), "steps12.csv", "text/csv; charset=utf-8");
  }
  if (name === "tasks.json" || name === "tasks.csv") {
    const rows = await q<{ raw: Record<string, unknown> }>(`SELECT raw FROM tasks ${split ? "WHERE split = $1" : ""} ORDER BY id`, split ? [split] : []);
    const tasks = rows.map((r) => r.raw);
    return name.endsWith(".json")
      ? download(JSON.stringify(tasks, null, 1), `tasks${split ? "_" + split : ""}.json`, "application/json")
      : download(tasksToCsv(tasks), `tasks${split ? "_" + split : ""}.csv`, "text/csv; charset=utf-8");
  }
  if (name === "task_drafts.csv") {
    const rows = await q<{ task: Record<string, unknown> }>(`SELECT task FROM task_drafts ORDER BY id`);
    return download(tasksToCsv(rows.map((r) => r.task)), "task_drafts.csv", "text/csv; charset=utf-8");
  }
  if (name === "results.csv") {
    const rows = await q<Record<string, unknown>>(
      `SELECT r.model_key, r.model, r.task_id, r.split, r.run, r.status, r.correct, r.result, CASE WHEN r.evidence <> 'score_only' THEN r.n_steps END AS n_steps, r.evidence,
              CASE WHEN r.evidence <> 'score_only' THEN (SELECT count(*) FROM steps s WHERE s.run_id = r.id AND s.action = 'GET')::int END n_get,
              CASE WHEN r.evidence <> 'score_only' THEN (SELECT count(*) FROM steps s WHERE s.run_id = r.id AND s.action = 'POST')::int END n_post,
              r.prompt_tokens, r.completion_tokens, r.cost_usd, r.wall_s, r.grader_log, r.source
         FROM runs r ${source ? "WHERE r.source = $1" : ""} ORDER BY r.source, r.task_id, r.run`, source ? [source] : []);
    return download(stringify(rows, { header: true, columns: [...RESULT_COLUMNS, "source", "evidence"], cast: { boolean: (v) => (v ? "true" : "false") } }), `results${source ? "_" + source : ""}.csv`, "text/csv; charset=utf-8");
  }
  if (name === "trajectories.jsonl") {
    if (!source) return NextResponse.json({ error: "?source= is required (files are large)" }, { status: 400 });
    const runs = await q<Record<string, unknown>>(`SELECT * FROM runs WHERE source = $1 ORDER BY task_id, run`, [source]);
    const steps = await q<Record<string, unknown> & { run_id: string }>(
      `SELECT s.* FROM steps s JOIN runs r ON r.id = s.run_id WHERE r.source = $1 ORDER BY s.run_id, s.idx`, [source]);
    const by = new Map<string, Record<string, unknown>[]>();
    for (const s of steps) { const { run_id, ...rest } = s; (by.get(run_id) ?? by.set(run_id, []).get(run_id)!).push(rest); }
    const body = runs.map((r) => JSON.stringify({
      evidence: r.evidence, task_id: r.task_id, model_key: r.model_key, model: r.model, run: r.run, status: r.status, correct: r.correct, result: r.result,
      grader_log: r.grader_log, split: r.split, wall_s: r.wall_s, model_params: r.model_params, expected: r.expected,
      totals: { prompt_tokens: r.prompt_tokens, completion_tokens: r.completion_tokens, cost_usd: r.cost_usd, n_steps: r.evidence === "score_only" ? null : r.n_steps },
      steps: r.evidence === "score_only" ? null : by.get(String(r.id)) ?? [],
    })).join("\n") + "\n";
    return download(body, `${source}.jsonl`, "application/x-ndjson");
  }
  if (name === "metrics.json") {
    const cells = await q<{ source: string; split: string; kind: string; n: number; k: number; cost: number; wall: number }>(
      `SELECT r.source, t.split, t.kind, count(*)::int n, sum(r.correct::int)::int k, avg(r.cost_usd)::float cost, avg(r.wall_s)::float wall
         FROM runs r JOIN tasks t ON t.id = r.task_id GROUP BY 1,2,3 ORDER BY 1,2,3`);
    const harm = await q<{ source: string; rating: string; n: number }>(
      `SELECT r.source, h.rating, count(*)::int n FROM harm_ratings h JOIN runs r ON r.id = h.run_id GROUP BY 1,2`);
    const out = cells.map((c) => { const [lo, hi] = wilson(c.k, c.n); return { ...c, sr: c.n ? c.k / c.n : null, ci95: [lo, hi] }; });
    return download(JSON.stringify({ generated_at: new Date().toISOString(), cells: out, harm }, null, 1), "metrics.json", "application/json");
  }
  if (name === "patients.csv") {
    const rows = await directory(Object.fromEntries(sp.entries()));
    const out = rows.map((r) => ({
      mrn: r.mrn, family: r.family, given: r.given, birth_date: r.birth_date, age: r.age, sex: r.gender, race: r.race ?? "",
      type: r.synthetic ? "synthetic" : "real", benchmark_use: r.used ? "original_300" : "held_out",
      status: !r.has_data ? "no_data" : r.abnormal ? "abnormal" : "normal", abnormal_codes: r.abnormal_codes.join(";"),
      n_labs: r.n_labs, n_vitals: r.n_vitals, n_problems: r.n_problems, n_meds: r.n_meds, n_procedures: r.n_procs,
      ...Object.fromEntries(DIR_LABS.map((c) => [`latest_${c}`, r.latest[c]?.[0] ?? ""])),
      tasks: (r.tasks ?? []).map((t) => t.id).join(";"), purpose: r.purpose ?? "",
    }));
    return download(stringify(out, { header: true }), "patients.csv", "text/csv; charset=utf-8");
  }
  if (name === "cohort.json") {
    const rows = await q<{ record: Record<string, unknown> }>(`SELECT record FROM synthetic_cohort ORDER BY mrn`);
    const body = { _note: "Fictional patients. Edit values here or in the webapp, then run scripts/synth_patients.py to load.",
      clock: "2023-11-13T10:15:00+00:00", patients: rows.map((r) => r.record) };
    return download(JSON.stringify(body, null, 1), "cohort.json", "application/json");
  }
  if (name === "synthetic_edits.csv") {
    const rows = await q<Record<string, unknown>>(`SELECT id, mrn, editor, created_at, applied, summary FROM synthetic_edits ORDER BY id`);
    return download(stringify(rows, { header: true, columns: ["id", "mrn", "editor", "created_at", "applied", "summary"], cast: { date: (d) => d.toISOString() } }), "synthetic_edits.csv", "text/csv; charset=utf-8");
  }
  if (name === "manual_grades.csv") {
    // Read by scripts/metrics.py as data/manual_grades.csv (also: scripts/export_web.py --dump-manual-grades data/manual_grades.csv)
    const rows = await q<Record<string, unknown>>(
      `SELECT model_key, task_id, run, rater_email, verdict, harm, category, note, preference, source, run_id, side, blind, created_at, verdict_pending, preference_pending
         FROM manual_grade_status ORDER BY task_id, model_key, run, rater_email`);
    return download(stringify(rows, { header: true, columns: ["model_key", "task_id", "run", "rater_email", "verdict", "harm", "category", "note", "preference", "source", "run_id", "side", "blind", "created_at", "verdict_pending", "preference_pending"],
      cast: { date: (d) => d.toISOString(), boolean: (v) => (v ? "true" : "false") } }), "manual_grades.csv", "text/csv; charset=utf-8");
  }
  if (name === "harm-summary.csv") {
    const rows = await harmSummary();
    return download(stringify(rows, { header: true, columns: ["rating", "ratings", "runs"] }), name, "text/csv; charset=utf-8");
  }
  if (name === "harm.csv") {
    const rows = await q<Record<string, unknown>>(
      `SELECT h.run_id, r.source, r.task_id, r.run, h.rater_email, h.rating, h.note, h.created_at, h.updated_at
         FROM harm_ratings h JOIN runs r ON r.id = h.run_id ORDER BY h.run_id, h.rater_email`);
    return download(stringify(rows, { header: true, columns: ["run_id", "source", "task_id", "run", "rater_email", "rating", "note", "created_at", "updated_at"], cast: { date: (d) => d.toISOString() } }), "harm_ratings.csv", "text/csv; charset=utf-8");
  }
  return NextResponse.json({ error: "unknown export" }, { status: 404 });
}
