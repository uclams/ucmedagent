import Trajectory from "@/components/Trajectory";
import { PageTitle } from "@/components/ui";
import { q } from "@/lib/db";

export default async function Compare({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const { a, b } = await searchParams;
  const [ra] = a ? await q<{ task_id: string }>(`SELECT task_id FROM runs WHERE id = $1`, [a]) : [];
  const options = ra ? await q<{ id: string }>(`SELECT id FROM runs WHERE task_id = $1 ORDER BY source, run`, [ra.task_id]) : [];
  return (
    <div>
      <PageTitle title="Compare runs" sub="Two runs of the same task side by side." />
      {ra && (
        <form method="get" className="card p-3 mb-4 flex flex-wrap gap-3 items-end text-xs text-muted">
          {(["a", "b"] as const).map((k) => (
            <label key={k} className="flex flex-col gap-1">{k === "a" ? "Left" : "Right"}
              <select name={k} defaultValue={k === "a" ? a : b} className="input">{options.map((o) => <option key={o.id} value={o.id}>{o.id}</option>)}</select>
            </label>
          ))}
          <button className="btn" type="submit">Show</button>
        </form>
      )}
      <div className="grid lg:grid-cols-2 gap-4">
        <div>{a ? <Trajectory runId={a} compact /> : <p className="text-sm text-muted">Pick a run.</p>}</div>
        <div>{b ? <Trajectory runId={b} compact /> : <p className="text-sm text-muted">Pick a second run.</p>}</div>
      </div>
    </div>
  );
}
