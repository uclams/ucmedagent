import Link from "next/link";
import { q } from "@/lib/db";
import { sources, sourceLabel } from "@/lib/queries";
import { Filters } from "@/components/Filters";
import { taskWhere, TASK_FILTER_FIELDS } from "@/lib/tags";
import { PageTitle, SplitBadge, Chip } from "@/components/ui";

type T = { id: string; new_id: string | null; split: string; base_type: string; kind: string; instruction: string; eval_mrn: string | null; variant_tags: string[] };

export default async function Tasks({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const src = await sources();
  const types = await q<{ base_type: string }>(`SELECT base_type FROM tasks GROUP BY base_type ORDER BY length(base_type), base_type`);
  const where: string[] = [], params: unknown[] = [];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replaceAll("$?", `$${params.length}`)); };
  if (sp.split) add("t.split = $?", sp.split);
  if (sp.type) add("t.base_type = $?", sp.type);
  if (sp.kind) add("t.kind = $?", sp.kind);
  where.push(...taskWhere({ step: sp.step, variant: sp.variant, role: sp.role, ptype: sp.ptype }, "t", params));
  if (sp.qs) add("(t.id ILIKE $? OR t.eval_mrn ILIKE $? OR t.instruction ILIKE $?)", `%${sp.qs}%`);
  const tasks = await q<T>(
    `SELECT id, new_id, split, base_type, kind, instruction, eval_mrn, variant_tags FROM tasks t
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY CASE split WHEN 'original' THEN 1 WHEN 'new_patient' THEN 2 WHEN 'reworded' THEN 3 ELSE 4 END,
               length(base_type), base_type, id LIMIT 500`, params);
  const fullOnly = src.filter((s) => !/\.(?:pilot|smoke|dbg|test)$/.test(s.source));
  const shown = sp.source ? src.filter((s) => s.source === sp.source) : fullOnly.length ? fullOnly : src;
  const ids = tasks.map((t) => t.id);
  const rates = ids.length
    ? await q<{ task_id: string; source: string; n: number; k: number }>(
        `SELECT task_id, source, count(*)::int n, sum(correct::int)::int k FROM runs WHERE task_id = ANY($1) GROUP BY 1,2`, [ids])
    : [];
  const rate = (t: string, s: string) => rates.find((r) => r.task_id === t && r.source === s);

  return (
    <div>
      <PageTitle title="Task explorer" sub="Every task in the benchmark. Cells show how many runs the automatic grader marked correct for each model." />
      <Filters
        values={sp}
        fields={[
          ...TASK_FILTER_FIELDS,
          { name: "type", label: "Task type", options: types.map((t) => ({ v: t.base_type, label: t.base_type })) },
          { name: "kind", label: "Kind", options: [{ v: "lookup", label: "Look-up" }, { v: "action", label: "Action" }] },
          { name: "source", label: "Model", options: src.map((s) => ({ v: s.source, label: sourceLabel(s) })) },
        ]}
      />
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>Task</th><th>Split</th><th>Kind</th><th>Instruction</th><th>Patient</th>
              {shown.map((s) => <th key={s.source} className="num">{sourceLabel(s)}</th>)}
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap"><Link className="link font-medium" href={`/tasks/${encodeURIComponent(t.id)}`}>{t.id}</Link>
                  {t.new_id && <div className="text-[11px] text-muted">{t.new_id}</div>}</td>
                <td><SplitBadge split={t.split} /></td>
                <td><Chip>{t.kind}</Chip></td>
                <td className="max-w-[520px]"><div className="line-clamp-2">{t.instruction}</div>
                  {t.variant_tags?.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{t.variant_tags.map((v) => <Chip key={v} tone="accent">{v}</Chip>)}</div>}</td>
                <td className="whitespace-nowrap">{t.eval_mrn ? <Link className="link" href={`/ehr/${t.eval_mrn}`}>{t.eval_mrn}</Link> : "—"}</td>
                {shown.map((s) => {
                  const r = rate(t.id, s.source);
                  return (
                    <td key={s.source} className="num">
                      {r ? <span className={r.k === r.n ? "text-ok" : r.k === 0 ? "text-bad" : "text-warn"}>{r.k}/{r.n}</span> : <span className="text-muted">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {tasks.length === 0 && <p className="p-4 text-sm text-muted">No tasks match.</p>}
      </div>
    </div>
  );
}
