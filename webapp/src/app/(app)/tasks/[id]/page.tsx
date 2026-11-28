import Link from "next/link";
import { notFound } from "next/navigation";
import { q } from "@/lib/db";
import { PageTitle, SplitBadge, Chip, AutomaticGrade, RunLink } from "@/components/ui";
import { usd } from "@/lib/stats";

export default async function TaskDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [t] = await q<{ id: string; split: string; kind: string; base_type: string; instruction: string; context: string; eval_mrn: string | null; sol: unknown; notes: string | null; variant_tags: string[]; new_id: string | null; status: string | null }>(
    `SELECT * FROM tasks WHERE id = $1`, [decodeURIComponent(id)]);
  if (!t) notFound();
  const runs = await q<{ id: string; source: string; run: number; status: string; correct: boolean; result: string | null; evidence: string; n_steps: number; cost_usd: number; wall_s: number }>(
    `SELECT id, source, run, status, correct, result, evidence, n_steps, cost_usd, wall_s FROM runs WHERE task_id = $1 ORDER BY source, run`, [t.id]);
  const ref = runs.find((r) => r.source === "reference");
  const others = runs.filter((r) => r.source !== "reference");
  return (
    <div>
      <PageTitle title={t.id} sub={<span className="flex flex-wrap gap-2 items-center"><SplitBadge split={t.split} /><Chip>{t.kind}</Chip><Chip>{t.base_type}</Chip>{t.new_id && <Chip tone="accent">{t.new_id}</Chip>}{t.status && <Chip tone="warn">{t.status}</Chip>}</span>}>
        {t.eval_mrn && <Link className="btn" href={`/ehr/${t.eval_mrn}${ref ? `?run=${encodeURIComponent(ref.id)}` : ""}`}>Open chart</Link>}
        {others.length > 0 && ref && <Link className="btn" href={`/compare?a=${encodeURIComponent(ref.id)}&b=${encodeURIComponent(others[0].id)}`}>Compare runs</Link>}
      </PageTitle>
      <div className="grid md:grid-cols-2 gap-4">
        <section className="card p-4"><h2 className="text-sm font-semibold mb-2">Instruction</h2><p className="text-sm">{t.instruction}</p>
          {t.variant_tags?.length > 0 && <div className="mt-2 flex gap-1 flex-wrap">{t.variant_tags.map((v) => <Chip key={v} tone="accent">{v}</Chip>)}</div>}</section>
        <section className="card p-4"><h2 className="text-sm font-semibold mb-2">Context given to the agent</h2><p className="pre">{t.context || "—"}</p>
          {t.sol != null && <p className="text-xs text-muted mt-2">Stored answer (sol): <code>{JSON.stringify(t.sol)}</code></p>}
          {t.notes && <p className="text-xs text-muted mt-2">Notes: {t.notes}</p>}</section>
      </div>
      <h2 className="text-sm font-semibold mt-6 mb-2">Runs</h2>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Model / source</th><th className="num">Run</th><th>Status</th><th>Grade</th><th>FINISH answer</th><th className="num">Steps</th><th className="num">Cost</th><th className="num">Time (s)</th></tr></thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id}>
                <td><RunLink id={r.id}>{r.source}</RunLink>{r.source === "reference" && <> <Chip tone="warn">not a model</Chip></>}</td>
                <td className="num">{r.run}</td><td>{r.status}</td><td><AutomaticGrade ok={r.correct} /></td>
                <td className="pre max-w-[320px]">{r.evidence === "score_only" ? "Score only" : r.result ?? "—"}</td><td className="num">{r.evidence === "score_only" ? "Withheld" : r.n_steps}</td>
                <td className="num">{usd(r.cost_usd)}</td><td className="num">{r.wall_s?.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {runs.length === 0 && <p className="p-4 text-sm text-muted">No runs for this task yet.</p>}
      </div>
    </div>
  );
}
