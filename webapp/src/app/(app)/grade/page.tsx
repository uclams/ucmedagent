import Link from "next/link";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { actionQueue, queue } from "@/lib/grading";
import { Chip } from "@/components/ui";
import { STEPS, STEP_LABEL } from "@/lib/tags";

const PRI = ["UCLA task — needs your grade", "Disagreement", "Original — needs your grade", "Done"];

async function TeamProgress({ rater, includeRef }: { rater: string; includeRef: boolean }) {
  const progress = await q<{ rater_email: string; n: number; tasks: number; ucla: number }>(
    `SELECT mg.rater_email, count(*)::int n, count(DISTINCT mg.task_id)::int tasks,
            count(*) FILTER (WHERE t.split <> 'original')::int ucla
       FROM manual_grade_status mg JOIN tasks t ON t.id = mg.task_id JOIN runs r ON r.id = mg.run_id
      WHERE NOT mg.verdict_pending AND r.evidence <> 'score_only' AND ($1::boolean OR r.source <> 'reference') GROUP BY 1 ORDER BY n DESC`, [includeRef]);
  const [tot] = await q<{ runs: number; ucla: number }>(
    `SELECT count(*)::int runs, count(*) FILTER (WHERE t.split <> 'original')::int ucla FROM runs r JOIN tasks t ON t.id = r.task_id WHERE r.evidence <> 'score_only' AND ($1::boolean OR r.source <> 'reference')`, [includeRef]);
  return (
    <div className="card">
      <div className="section-h">Human grades across all runs</div>
      <table className="tbl"><thead><tr><th>Rater</th><th className="num">Runs graded</th><th className="num">of {tot.runs}</th><th className="num">UCLA</th></tr></thead>
        <tbody>{progress.map((p) => (
          <tr key={p.rater_email} className={p.rater_email === rater ? "font-semibold" : ""}><td>{p.rater_email}</td><td className="num">{p.n}</td>
            <td className="num">{tot.runs ? Math.round((100 * p.n) / tot.runs) : 0}%</td><td className="num">{p.ucla}/{tot.ucla}</td></tr>))}
          {progress.length === 0 && <tr><td colSpan={4} className="text-muted">No grades yet.</td></tr>}
        </tbody></table>
    </div>
  );
}

export default async function GradeQueue({ searchParams }: { searchParams: Promise<{ step?: string; ref?: string; show?: string; reviewed?: string }> }) {
  const rater = await requireUser();
  const sp = await searchParams;
  const includeRef = sp.ref === "1";
  const focused = sp.show !== "all" && !includeRef;
  const fullPanel = focused && sp.show === "panel";
  const shown = focused ? await actionQueue(rater, sp.step, fullPanel) : await queue(rater, includeRef, { step: sp.step });
  const remaining = shown.reduce((count, task) => count + task.n_runs, 0);
  const pending = await q<{ task_id: string }>(`SELECT DISTINCT task_id FROM manual_grade_status WHERE rater_email=$1 AND (verdict_pending OR preference_pending)`, [rater]);
  const keep = new URLSearchParams(Object.entries({ ref: sp.ref, step: sp.step, show: fullPanel ? "panel" : focused ? undefined : "all" }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div>
      <div className="flex flex-wrap items-end gap-2 mb-2">
        <div>
          <h1 className="text-[15px] font-semibold">Grade queue</h1>
          {fullPanel ? <p className="text-sm"><strong>{remaining} model {remaining === 1 ? "response" : "responses"} left to review.</strong> Give each response one grade.</p>
            : focused && <p className="text-sm">{remaining} runs need your review across {shown.length} tasks.</p>}
          <p className="text-[11px] text-muted">Start with the next case needing a team review. Medication conflicts and other actions take priority. A disagreement with the benchmark or a potentially harmful rating requests a second reviewer.</p>
        </div>
        <a className="btn ml-auto" href="/api/export/manual_grades.csv">Download manual_grades.csv</a>
        <Link className="btn" href="/agreement">Agreement →</Link>
      </div>
      {sp.reviewed && <p className="card p-3 mb-2">Re-reviewed comparison saved.</p>}
      {pending.map((p) => <p className="card p-3 mb-2 text-sm" key={p.task_id}><b>Earlier comparison needs re-review.</b> A withheld trajectory was displayed as an absent answer. <Link className="link" href={`/grade/${encodeURIComponent(p.task_id)}?review=1`}>Review corrected evidence for {p.task_id}</Link></p>)}
      <form method="get" className="card p-2 mb-2 flex flex-wrap items-end gap-2 text-[12px]">
        <label className="flex flex-col text-[11px] text-muted">Step
          <select name="step" defaultValue={sp.step ?? ""} className="input"><option value="">All</option>{STEPS.map((s) => <option key={s} value={s}>{STEP_LABEL[s]}</option>)}</select></label>
        <label className="flex flex-col text-[11px] text-muted">Show
          <select name="show" defaultValue={sp.show ?? ""} className="input"><option value="">Needs action</option><option value="panel">Full study review · completed models</option><option value="all">All tasks with runs</option></select></label>
        <label className="flex items-center gap-1 pb-1"><input type="checkbox" name="ref" value="1" defaultChecked={includeRef} /> include reference runs (for practice / testing)</label>
        <button className="btn btn-primary" type="submit">Apply</button>
        {shown[0] && <Link className="btn ml-auto" href={`/grade/${encodeURIComponent(shown[0].task_id)}${keep ? `?${keep}` : ""}`}>Start grading →</Link>}
      </form>
      <div className={fullPanel ? "" : "grid lg:grid-cols-[1fr_320px] gap-2"}>
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>#</th><th>Task</th><th>Step</th><th>Instruction</th><th className="num">{focused ? "Runs needing review" : "Runs"}</th>{!focused && <><th className="num">Graded by you</th><th className="num">All grades</th></>}<th>Status</th></tr></thead>
            <tbody>
              {shown.map((i, n) => (
                <tr key={i.task_id}>
                  <td className="num">{n + 1}</td>
                  <td className="whitespace-nowrap"><Link className="link font-medium" href={`/grade/${encodeURIComponent(i.task_id)}${keep ? `?${keep}` : ""}`}>{i.task_id}</Link></td>
                  <td className="whitespace-nowrap">{STEP_LABEL[i.step] ?? i.step}</td>
                  <td className="max-w-[460px]"><div className="line-clamp-1">{i.instruction}</div></td>
                  <td className="num">{i.n_runs}</td>{"n_mine" in i && "n_grades" in i && <><td className="num">{Number(i.n_mine)}</td><td className="num">{Number(i.n_grades)}</td></>}
                  <td><Chip tone={i.priority === 0 ? "accent" : i.priority === 1 ? "bad" : i.priority === 2 ? "neutral" : "ok"}>{focused ? ["Second opinion","Medication conflict","Action task","Check result"][i.priority] : PRI[i.priority]}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className="p-3 text-[12px] text-muted">{focused ? "You are caught up for these filters. Choose All tasks with runs to audit other cases." : "No runs match these filters."}</p>}
        </div>
        {!fullPanel && <TeamProgress rater={rater} includeRef={includeRef} />}
      </div>
    </div>
  );
}
