import Link from "next/link";
import { q } from "@/lib/db";
import { PageTitle, Chip } from "@/components/ui";

const RES = ["Observation", "Condition", "MedicationRequest", "Procedure"];

export default async function Coverage({ searchParams }: { searchParams: Promise<{ resource?: string; qs?: string }> }) {
  const sp = await searchParams;
  const resource = RES.includes(sp.resource ?? "") ? sp.resource! : "Observation";
  const [summary] = await q<{ total: number; with_data: number; used: number; held: number; held_data: number }>(
    `SELECT count(*)::int total,
            count(*) FILTER (WHERE n_observation+n_condition+n_medicationrequest+n_procedure > 0)::int with_data,
            count(*) FILTER (WHERE used)::int used, count(*) FILTER (WHERE NOT used)::int held,
            count(*) FILTER (WHERE NOT used AND n_observation+n_condition+n_medicationrequest+n_procedure > 0)::int held_data
       FROM coverage_counts`);
  const params: unknown[] = [resource];
  let extra = "";
  if (sp.qs) { params.push(`%${sp.qs}%`); extra = `AND (c.code ILIKE $2 OR c.display ILIKE $2)`; }
  const codes = await q<{ code: string; display: string; patients: number; held_out: number; with_24h: number; n: number }>(
    `SELECT c.code, max(c.display) display, count(DISTINCT c.mrn)::int patients,
            count(DISTINCT c.mrn) FILTER (WHERE NOT cc.used)::int held_out,
            count(DISTINCT c.mrn) FILTER (WHERE c.n_24h > 0)::int with_24h, sum(c.n)::int n
       FROM coverage_codes c JOIN coverage_counts cc ON cc.mrn = c.mrn
      WHERE c.resource = $1 ${extra} GROUP BY c.code ORDER BY patients DESC, n DESC LIMIT 150`, params);
  const held = await q<{ mrn: string; n_observation: number; n_condition: number; n_medicationrequest: number; n_procedure: number }>(
    `SELECT * FROM coverage_counts WHERE NOT used AND n_observation+n_condition+n_medicationrequest+n_procedure > 0`);
  return (
    <div>
      <PageTitle title="Coverage" sub="What data exists on the test server, for designing new tasks. 'Within 24h' counts patients with a record in the 24 hours before the benchmark clock." />
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
        {[["Patients on server", summary.total], ["With clinical data", summary.with_data], ["Used by original 300", summary.used], ["Held out", summary.held], ["Held out with clinical data", summary.held_data]].map(([l, n]) => (
          <div key={l} className="card p-3"><div className="text-xs text-muted">{l}</div><div className="text-xl font-semibold">{n}</div></div>
        ))}
      </div>
      <section className="card p-3 mb-5">
        <h2 className="text-sm font-semibold mb-2">Held-out patients with clinical data</h2>
        <div className="flex flex-wrap gap-2 text-sm">{held.map((h) => (
          <Link key={h.mrn} href={`/ehr/${h.mrn}`} className="btn">{h.mrn} <span className="text-muted text-xs">{h.n_observation} obs · {h.n_condition} problems · {h.n_medicationrequest} meds</span></Link>
        ))}</div>
        <p className="text-xs text-muted mt-2">The other held-out patients have demographics only, so only look-up/order tasks that need no chart data (MRN, age, record BP, referral) can use them.</p>
      </section>
      <form method="get" className="card p-3 mb-4 flex flex-wrap gap-3 items-end">
        <div className="flex gap-1" role="tablist" aria-label="Resource">
          {RES.map((r) => <Link key={r} href={`?resource=${r}`} className={`btn ${r === resource ? "btn-primary" : ""}`}>{r}</Link>)}
        </div>
        <input type="hidden" name="resource" value={resource} />
        <input name="qs" defaultValue={sp.qs ?? ""} className="input" placeholder="code or name" aria-label="Filter codes" />
        <button className="btn" type="submit">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Code</th><th>Name</th><th className="num">Patients</th><th className="num">Held-out pts</th><th className="num">Pts within 24h</th><th className="num">Records</th></tr></thead>
          <tbody>{codes.map((c) => (
            <tr key={c.code || "(none)"}><td className="font-medium">{c.code || <span className="text-subtle font-normal">(no code)</span>}</td><td>{c.display || <span className="text-subtle">Text-only observation</span>}</td><td className="num">{c.patients}</td>
              <td className="num">{c.held_out ? <Chip tone="accent">{c.held_out}</Chip> : 0}</td><td className="num">{c.with_24h}</td><td className="num">{c.n.toLocaleString()}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
