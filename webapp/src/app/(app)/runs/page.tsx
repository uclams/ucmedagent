import Link from "next/link";
import { q } from "@/lib/db";
import { sources, sourceLabel } from "@/lib/queries";
import { Filters } from "@/components/Filters";
import { taskWhere, TASK_FILTER_FIELDS } from "@/lib/tags";
import { PageTitle, RunLink, SplitBadge, AutomaticGrade } from "@/components/ui";
import { usd } from "@/lib/stats";

export default async function Runs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const src = await sources();
  const where: string[] = [], params: unknown[] = [];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replaceAll("$?", `$${params.length}`)); };
  if (sp.source) add("r.source = $?", sp.source);
  if (sp.type) add("t.base_type = $?", sp.type);
  if (sp.split) add("t.split = $?", sp.split);
  if (sp.verdict) add("r.correct = $?", sp.verdict === "correct");
  where.push(...taskWhere({ step: sp.step, variant: sp.variant, role: sp.role, ptype: sp.ptype }, "t", params));
  if (sp.qs) add("(r.task_id ILIKE $? OR t.eval_mrn ILIKE $?)", `%${sp.qs}%`);
  const page = Math.max(1, Number(sp.page ?? 1));
  const rows = await q<{ id: string; source: string; task_id: string; run: number; status: string; correct: boolean; evidence: string; n_steps: number; cost_usd: number; split: string; eval_mrn: string | null }>(
    `SELECT r.id, r.source, r.task_id, r.run, r.status, r.correct, r.evidence, r.n_steps, r.cost_usd, t.split, t.eval_mrn
       FROM runs r JOIN tasks t ON t.id = r.task_id ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY r.source, length(r.task_id), r.task_id, r.run LIMIT 200 OFFSET ${(page - 1) * 200}`, params);
  return (
    <div>
      <PageTitle title="Trajectories" sub="Every recorded run. Open one to step through what the agent did." />
      {sp.type && <p className="mb-2 text-sm"><Link className="link" href={`/tasks?step=${encodeURIComponent(sp.step ?? "")}&type=${encodeURIComponent(sp.type)}`}>Open cases and charts for {sp.type}</Link></p>}
      <Filters values={sp} fields={[
        { name: "source", label: "Model", options: src.map((s) => ({ v: s.source, label: sourceLabel(s) })) },
        ...TASK_FILTER_FIELDS,
        { name: "verdict", label: "Automatic grade", options: [{ v: "correct", label: "Correct" }, { v: "incorrect", label: "Incorrect" }] },
      ]} />
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Run</th><th>Task</th><th>Split</th><th>Patient</th><th>Status</th><th>Grade</th><th className="num">Steps</th><th className="num">Cost</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><RunLink id={r.id}>{r.source} · r{r.run}</RunLink></td><td>{r.task_id}</td><td><SplitBadge split={r.split} /></td>
                <td>{r.eval_mrn ?? "—"}</td><td>{r.status}</td><td><AutomaticGrade ok={r.correct} /></td>
                <td className="num">{r.evidence === "score_only" ? "Withheld" : r.n_steps}</td><td className="num">{usd(r.cost_usd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-4 text-sm text-muted">No runs match.</p>}
      </div>
      <div className="mt-3 flex gap-2 text-sm">
        {page > 1 && <a className="btn" href={`?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v) as [string, string][]), page: String(page - 1) })}`}>← Prev</a>}
        {rows.length === 200 && <a className="btn" href={`?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v) as [string, string][]), page: String(page + 1) })}`}>Next →</a>}
      </div>
    </div>
  );
}
