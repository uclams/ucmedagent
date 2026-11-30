"use server";
import { redirect } from "next/navigation";
import { withClient } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { actionRuns, CATEGORIES, fullStudyModels, taskOptions, VERDICTS } from "@/lib/grading";
import { HARM } from "@/lib/consts";

export type GradeState = { error?: string } | null;

export async function submitGrades(_prev: GradeState, fd: FormData): Promise<GradeState> {
  const rater = await requireUser();
  const taskId = String(fd.get("task_id") ?? "");
  const review = fd.get("review") === "1";
  const blind = !review && fd.get("blind") === "1";
  const pref = String(fd.get("preference") ?? "");
  const base = `/grade/${encodeURIComponent(taskId)}`;
  const back = String(fd.get("back") ?? base);
  const sides = (["A", "B"] as const).filter((s) => fd.get(`run_${s}`));
  if (!sides.length || !["", "A", "B", "tie"].includes(pref)) return { error: "Choose a valid comparison." };
  const opts = await taskOptions(taskId, rater, fd.get("ref") === "1", review);
  const resolve = (s: "A" | "B") => opts.find((r) => r.token === fd.get(`run_${s}`));
  if (review && (fd.get("attest") !== "1" || sides.length !== 2 || opts.length !== 2))
    return { error: "Refresh this comparison and confirm you reviewed both runs." };
  if (sides.length === 2 && fd.get("run_A") === fd.get("run_B")) return { error: "Choose two different runs." };
  const rows: (string | number | boolean | null)[][] = [];
  for (const side of sides) {
    const run = resolve(side);
    if (!run) return { error: "This grading form is out of date. Refresh before saving." };
    const verdict = String(fd.get(`verdict_${side}`) ?? "");
    const harm = String(fd.get(`harm_${side}`) ?? "") || null;
    const category = String(fd.get(`category_${side}`) ?? "") || null;
    const note = String(fd.get(`note_${side}`) ?? "").slice(0, 4000) || null;
    if (!VERDICTS.some((v) => v.v === verdict)) return { error: `Choose a verdict for Model ${side}.` };
    if (verdict !== "correct" && !harm) return { error: `Choose a harm rating for Model ${side}.` };
    if (harm && !HARM.some((h) => h.v === harm)) return { error: "Invalid harm rating." };
    if (category && !CATEGORIES.some(([c]) => c === category)) return { error: "Invalid failure category." };
    const other = resolve(side === "A" ? "B" : "A");
    const preference = other && pref ? (pref === "tie" ? "tie" : pref === side ? "preferred" : "not_preferred") : null;
    rows.push([run.id, taskId, run.model_key, run.source, run.run, rater, verdict, harm, category, note, preference, other?.id ?? null, side, blind]);
  }
  const saved = await withClient(async (c) => {
    await c.query("BEGIN");
    try {
      const ids = rows.map((r) => r[0]);
      // Hold the evidence and flag rows through both writes so concurrent submissions cannot consume a review twice.
      const available = await c.query("SELECT id,evidence FROM runs WHERE id=ANY($1) ORDER BY id FOR UPDATE", [ids]);
      const mode = fd.get("action_queue");
      if (!review && (mode === "1" || mode === "panel")) {
        const pending = await c.query(actionRuns + " SELECT id FROM actionable WHERE id=ANY($4::text[])", [rater,taskId,mode === "panel" ? fullStudyModels : null,ids]);
        if (pending.rowCount !== ids.length) {
          await c.query("ROLLBACK");
          return false;
        }
      }
      const flags = await c.query(`SELECT f.grade_id FROM grade_review_flags f JOIN manual_grades g ON g.id=f.grade_id
        WHERE g.run_id=ANY($1) AND g.rater_email=$2 AND f.reviewed_at IS NULL ORDER BY f.grade_id FOR UPDATE OF f`, [ids, rater]);
      if (available.rowCount !== rows.length || (review ? flags.rowCount !== 2 : flags.rowCount || available.rows.some((r) => r.evidence === "score_only"))) {
        await c.query("ROLLBACK");
        return false;
      }
      for (const row of rows.sort((a,b) => String(a[0]).localeCompare(String(b[0])))) {
        await c.query(`INSERT INTO manual_grades (run_id, task_id, model_key, source, run, rater_email, verdict, harm, category, note, preference, pair_run_id, side, blind)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
          ON CONFLICT (run_id,rater_email) DO UPDATE SET verdict=EXCLUDED.verdict,harm=EXCLUDED.harm,category=EXCLUDED.category,
          note=EXCLUDED.note,preference=EXCLUDED.preference,pair_run_id=EXCLUDED.pair_run_id,side=EXCLUDED.side,
          blind=manual_grades.blind AND EXCLUDED.blind,updated_at=now()`, row);
      }
      if (review) await c.query("UPDATE grade_review_flags SET reviewed_at=now() WHERE grade_id=ANY($1)", [flags.rows.map((f) => f.grade_id)]);
      await c.query("COMMIT");
      return true;
    } catch (error) {
      await c.query("ROLLBACK");
      throw error;
    }
  });
  if (!saved) return { error: "This comparison has already been reviewed or its evidence changed. Refresh the queue." };
  if (review) redirect("/grade?reviewed=1");
  const dest = back.startsWith(base + "?") ? back : base;
  redirect(dest + (dest.includes("?") ? "&" : "?") + "saved=1");
}
