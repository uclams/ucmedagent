import "server-only";
import { q } from "@/lib/db";

export type SourceRow = { source: string; model_key: string; label: string; is_reference: boolean; grp: string | null; published_sr: number | null; est_cost: boolean; cost_backend: string | null };

export async function sources(): Promise<SourceRow[]> {
  return q<SourceRow>(
    `SELECT r.source, r.model_key, COALESCE(m.label, r.model_key) AS label, COALESCE(m.is_reference, false) AS is_reference,
            m.grp, m.published_sr, COALESCE(bool_or(r.model_params->>'backend' IN ('claude-code', 'local')), false) AS est_cost,
            max(r.model_params->>'backend') AS cost_backend
       FROM runs r LEFT JOIN models m ON m.key = r.model_key
      GROUP BY r.source, r.model_key, m.label, m.is_reference, m.grp, m.published_sr
      ORDER BY is_reference DESC, label, source`,
  );
}

export function sourceLabel(s: { source: string; model_key: string; label: string }) {
  const tag = s.source.startsWith(s.model_key + ".") ? s.source.slice(s.model_key.length + 1) : s.source === s.model_key ? "" : s.source;
  return tag ? `${s.label} · ${tag}` : s.label;
}

export type Cell = { source: string; split: string; kind: string; n: number; k: number };

export async function cells(): Promise<Cell[]> {
  return q<Cell>(
    `SELECT r.source, t.split, t.kind, count(*)::int AS n, sum(r.correct::int)::int AS k
       FROM runs r JOIN tasks t ON t.id = r.task_id GROUP BY 1,2,3`,
  );
}

export type Overall = { source: string; n: number; k: number; cost: number; wall: number; tasks_multi: number; tasks_all_ok: number; max_runs: number };

export async function overall(): Promise<Overall[]> {
  return q<Overall>(
    `WITH pt AS (SELECT source, task_id, count(*) AS n, bool_and(correct) AS allc FROM runs GROUP BY 1,2)
     SELECT r.source, count(*)::int AS n, sum(r.correct::int)::int AS k, avg(r.cost_usd)::float AS cost, avg(r.wall_s)::float AS wall,
            (SELECT count(*) FROM pt WHERE pt.source = r.source AND pt.n >= 3)::int AS tasks_multi,
            (SELECT count(*) FROM pt WHERE pt.source = r.source AND pt.n >= 3 AND pt.allc)::int AS tasks_all_ok,
            max(r.run)::int AS max_runs
       FROM runs r GROUP BY r.source`,
  );
}
