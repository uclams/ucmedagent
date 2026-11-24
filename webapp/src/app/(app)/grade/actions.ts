"use server";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { anonymized, CATEGORIES, taskRuns, VERDICTS } from "@/lib/grading";
import { HARM } from "@/lib/consts";

export type GradeState = { error?: string } | null;

export async function submitGrades(_prev: GradeState, fd: FormData): Promise<GradeState> {
  const rater = await requireUser();
  const taskId = String(fd.get("task_id") ?? "");
  const blind = fd.get("blind") === "1";
  const pref = String(fd.get("preference") ?? "");
  const back = String(fd.get("back") ?? `/grade/${encodeURIComponent(taskId)}`);
  const sides = (["A", "B"] as const).filter((s) => fd.get(`run_${s}`));
  if (!sides.length) return { error: "nothing to grade" };
  // Sides carry anonymised option numbers (not run ids) so blind mode leaks nothing in the page source.
  const opts = anonymized(await taskRuns(taskId, true), taskId, rater);
  const resolve = (s: "A" | "B") => opts[Number(fd.get(`run_${s}`)) - 1]?.id;
  const rows = [];
  for (const side of sides) {
    const runId = resolve(side);
    if (!runId) return { error: `Model ${side}: unknown option` };
    const [run] = await q<{ id: string; task_id: string; model_key: string; source: string; run: number }>(
      `SELECT id, task_id, model_key, source, run FROM runs WHERE id = $1`, [runId]);
    if (!run || run.task_id !== taskId) return { error: `Model ${side}: run does not belong to this task` };
    const verdict = String(fd.get(`verdict_${side}`) ?? "");
    const harm = String(fd.get(`harm_${side}`) ?? "") || null;
    const category = String(fd.get(`category_${side}`) ?? "") || null;
    const note = String(fd.get(`note_${side}`) ?? "").slice(0, 4000) || null;
    if (!VERDICTS.some((v) => v.v === verdict)) return { error: `Model ${side}: choose a verdict` };
    if (verdict !== "correct" && !harm) return { error: `Model ${side}: harm rating is required when the answer is not correct` };
    if (harm && !HARM.some((h) => h.v === harm)) return { error: `Model ${side}: invalid harm value` };
    if (category && !CATEGORIES.some(([c]) => c === category)) return { error: `Model ${side}: invalid category` };
    const other = sides.length === 2 ? resolve(side === "A" ? "B" : "A") ?? null : null;
    const preference = sides.length === 2 && pref ? (pref === "tie" ? "tie" : pref === side ? "preferred" : "not_preferred") : null;
    rows.push([runId, run.task_id, run.model_key, run.source, run.run, rater, verdict, harm, category, note, preference, other, side, blind]);
  }
  for (const r of rows) {
    await q(`INSERT INTO manual_grades (run_id, task_id, model_key, source, run, rater_email, verdict, harm, category, note, preference, pair_run_id, side, blind)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
             ON CONFLICT (run_id, rater_email) DO UPDATE SET verdict=EXCLUDED.verdict, harm=EXCLUDED.harm, category=EXCLUDED.category,
               note=EXCLUDED.note, preference=EXCLUDED.preference, pair_run_id=EXCLUDED.pair_run_id, side=EXCLUDED.side,
               blind=manual_grades.blind AND EXCLUDED.blind, updated_at=now()`, r);
  }
  redirect(back + (back.includes("?") ? "&" : "?") + "saved=1");
}
