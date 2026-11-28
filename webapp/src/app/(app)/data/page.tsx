import { q } from "@/lib/db";
import { sources, sourceLabel } from "@/lib/queries";
import { PageTitle } from "@/components/ui";
import { TaskUploader, RunsUploader } from "@/components/Uploader";
import { SPLITS, SPLIT_LABEL, TASK_COLUMNS } from "@/lib/consts";

export default async function DataPage() {
  const src = await sources();
  const uploads = await q<{ id: number; kind: string; filename: string; uploaded_by: string; n_rows: number; created_at: string }>(
    `SELECT id, kind, filename, uploaded_by, n_rows, created_at::text FROM task_uploads ORDER BY id DESC LIMIT 15`);
  const [{ n: drafts }] = await q<{ n: number }>(`SELECT count(*)::int n FROM task_drafts`);
  return (
    <div>
      <PageTitle title="Import / Export" sub="JSON is the canonical task format (the benchmark's own); CSV uses the same columns as the team task-writing sheet so it round-trips through Excel or Google Sheets." />
      <div className="grid lg:grid-cols-2 gap-4">
        <section className="card p-4">
          <h2 className="font-semibold">Download tasks</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="btn" href="/api/export/tasks.json">All tasks · JSON</a>
            <a className="btn" href="/api/export/tasks.csv">All tasks · CSV</a>
            {SPLITS.map((s) => <a key={s} className="btn" href={`/api/export/tasks.csv?split=${s}`}>{SPLIT_LABEL[s]} · CSV</a>)}
            <a className="btn" href="/api/export/task_drafts.csv">Uploaded drafts ({drafts}) · CSV</a>
          </div>
          <p className="text-xs text-muted mt-3">CSV columns: <code>{TASK_COLUMNS.join(", ")}</code>. <code>sol</code> is JSON (e.g. <code>[&quot;S1234567&quot;]</code>); <code>variant_tags</code> is semicolon-separated.</p>
        </section>
        <section className="card p-4">
          <h2 className="font-semibold">Upload tasks (CSV or JSON)</h2>
          <p className="text-xs text-muted mt-1 mb-3">Checked on the server: required fields, id prefix (picks the grader), patient exists, task1 answer, fixed clock in context, and that new-patient tasks do not reuse original-task patients. Valid uploads are saved as <b>drafts</b> for review; the frozen task set is never overwritten here.</p>
          <TaskUploader />
        </section>
        <section className="card p-4">
          <h2 className="font-semibold">Download results</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="btn" href="/api/export/steps12.csv">Full Steps 1–2 study · CSV</a>
            <a className="btn" href="/api/export/results.csv">Run summaries with automatic grades · CSV</a>
            <a className="btn" href="/api/export/metrics.json">Automatic benchmark metrics · JSON</a>
            <a className="btn" href="/api/export/manual_grades.csv">Saved reviewer grades · CSV</a>
            <a className="btn" href="/api/export/harm.csv">Harm ratings · CSV</a>
          </div>
          <div className="mt-3 text-sm">Trajectory exports (JSONL, one run per line). Withheld replays have a score and a null steps field.
            <div className="mt-2 flex flex-wrap gap-2">{src.map((s) => <a key={s.source} className="btn" href={`/api/export/trajectories.jsonl?source=${encodeURIComponent(s.source)}`}>{sourceLabel(s)}</a>)}</div>
          </div>
        </section>
        <section className="card p-4">
          <h2 className="font-semibold">Upload runs (JSONL)</h2>
          <p className="text-xs text-muted mt-1 mb-3">Same format as <code>scripts/run.py</code> output, e.g. runs made on another laptop. Each line needs task_id, run, status, correct, steps. Re-uploading the same source replaces those runs.</p>
          <RunsUploader />
        </section>
      </div>
      <section className="card p-4 mt-4">
        <h2 className="font-semibold mb-2">Recent uploads</h2>
        <table className="tbl"><thead><tr><th>#</th><th>Kind</th><th>File</th><th>By</th><th className="num">Rows</th><th>When</th></tr></thead>
          <tbody>{uploads.map((u) => <tr key={u.id}><td>{u.id}</td><td>{u.kind}</td><td>{u.filename}</td><td>{u.uploaded_by}</td><td className="num">{u.n_rows}</td><td>{u.created_at.slice(0, 16)}</td></tr>)}</tbody></table>
        {uploads.length === 0 && <p className="text-sm text-muted">None yet.</p>}
      </section>
    </div>
  );
}
