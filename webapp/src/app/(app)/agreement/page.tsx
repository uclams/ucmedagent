import Link from "next/link";
import { requireUser } from "@/lib/session";
import { q } from "@/lib/db";
import { cohenKappa } from "@/lib/kappa";
import { pct } from "@/lib/stats";
import { Chip } from "@/components/ui";
import { roleOf, stepOf, variantOf, STEP_LABEL, VARIANT_LABEL, TASK_FILTER_FIELDS } from "@/lib/tags";
import { Filters } from "@/components/Filters";

type G = { run_id: string; task_id: string; source: string; run: number; rater_email: string; verdict: string; harm: string | null; auto: boolean;
  evidence: string; preference_pending: boolean; split: string; base_type: string; variant_tags: string[] };

const k = (x: number | null) => (x === null ? "—" : x.toFixed(2));

function AgreeRow({ label, rows }: { label: string; rows: G[] }) {
  const man = rows.map((r) => (r.verdict === "correct" ? "correct" : "incorrect"));
  const aut = rows.map((r) => (r.auto ? "correct" : "incorrect"));
  const s = cohenKappa(man, aut);
  return <tr><td>{label}</td><td className="num">{s.n}</td><td className="num">{s.n ? pct(s.po) : "—"}</td><td className="num">{k(s.kappa)}</td>
    <td className="num">{rows.filter((r) => r.verdict === "partial").length}</td></tr>;
}

export default async function Agreement({ searchParams }: { searchParams: Promise<{ ref?: string; step?: string; variant?: string; role?: string; ptype?: string }> }) {
  const [sp, rater] = await Promise.all([searchParams, requireUser()]);
  const all = await q<G>(
    `SELECT mg.run_id, mg.task_id, mg.source, mg.run, mg.rater_email, mg.verdict, mg.harm, mg.preference_pending, r.evidence, r.correct auto, t.split, t.base_type, t.variant_tags
       FROM manual_grade_status mg JOIN runs r ON r.id = mg.run_id JOIN tasks t ON t.id = mg.task_id
      WHERE NOT mg.verdict_pending AND ($1::boolean OR mg.source <> 'reference')`, [sp.ref === "1"]);
  const [pending] = await q<{ n: number }>("SELECT count(*)::int n FROM manual_grade_status WHERE verdict_pending");
  const rows = all.filter((g) => (!sp.step || stepOf(g) === sp.step) && (!sp.variant || g.variant_tags?.includes(sp.variant)) && (!sp.role || g.variant_tags?.includes(sp.role))
    && (!sp.ptype || g.variant_tags?.includes(sp.ptype) || (sp.ptype === "real_patient" && !g.variant_tags?.includes("synthetic_patient") && g.split === "original")));

  // Confusion: manual verdict × auto
  const V = ["correct", "partial", "incorrect"] as const;
  const cm = V.map((v) => [rows.filter((r) => r.verdict === v && r.auto).length, rows.filter((r) => r.verdict === v && !r.auto).length]);
  const group = (key: (g: G) => string | null) => {
    const m = new Map<string, G[]>();
    for (const r of rows) { const kk = key(r); if (kk) (m.get(kk) ?? m.set(kk, []).get(kk)!).push(r); }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  };

  // Inter-rater: items graded by ≥2 raters
  const byItem = new Map<string, G[]>();
  for (const r of rows) (byItem.get(r.run_id) ?? byItem.set(r.run_id, []).get(r.run_id)!).push(r);
  const multi = [...byItem.entries()].filter(([, gs]) => new Set(gs.map((g) => g.rater_email)).size >= 2);
  const pairSeq = new Map<string, { a: string[]; b: string[] }>();
  const pooled = { a: [] as string[], b: [] as string[] };
  for (const [, gs] of multi) {
    const sorted = [...gs].sort((x, y) => x.rater_email.localeCompare(y.rater_email));
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) {
      const key = `${sorted[i].rater_email} × ${sorted[j].rater_email}`;
      const p = pairSeq.get(key) ?? pairSeq.set(key, { a: [], b: [] }).get(key)!;
      p.a.push(sorted[i].verdict); p.b.push(sorted[j].verdict);
      pooled.a.push(sorted[i].verdict); pooled.b.push(sorted[j].verdict);
    }
  }
  const pooledK = cohenKappa(pooled.a, pooled.b);
  const disAuto = rows.filter((r) => (r.verdict === "correct") !== r.auto);
  const disRaters = multi.filter(([, gs]) => new Set(gs.map((g) => g.verdict)).size > 1);
  const gradeLink = (g: G) => {
    if (g.preference_pending && g.rater_email === rater) return `/grade/${encodeURIComponent(g.task_id)}?review=1`;
    if (g.evidence === "score_only") return `/runs/${encodeURIComponent(g.run_id)}`;
    return `/grade/${encodeURIComponent(g.task_id)}?run=${encodeURIComponent(g.run_id)}&reveal=1${g.source === "reference" ? "&ref=1" : ""}`;
  };

  return (
    <div>
      {pending.n > 0 && <p className="card p-2 mb-2 text-sm">{pending.n} {pending.n === 1 ? "verdict awaiting source re-review is" : "verdicts awaiting source re-review are"} excluded from agreement.</p>}
      <div className="flex flex-wrap items-end gap-2 mb-2">
        <div>
          <h1 className="text-[15px] font-semibold">Agreement</h1>
          <p className="text-[11px] text-muted">Manual grades vs the benchmark&apos;s automatic grader, and between raters. Manual vs auto uses a binary verdict (partially correct counts as not correct). Inter-rater uses all three verdicts. Cohen&apos;s κ: &lt;0.2 slight, 0.2–0.4 fair, 0.4–0.6 moderate, 0.6–0.8 substantial, &gt;0.8 almost perfect.</p>
        </div>
        <a className="btn ml-auto" href="/api/export/manual_grades.csv">Download manual_grades.csv</a>
      </div>
      <Filters values={sp as Record<string, string | undefined>} fields={[...TASK_FILTER_FIELDS, { name: "ref", label: "Reference runs", options: [{ v: "1", label: "Include (testing)" }] }]} />
      {rows.length === 0 ? <p className="card p-3 text-[12px] text-muted">No manual grades yet. Grade runs from the <Link className="link" href="/grade">Grade queue</Link>.</p> : (
        <div className="grid lg:grid-cols-2 gap-2">
          <section className="card">
            <div className="section-h">Confusion matrix · {rows.length} manual grade(s)</div>
            <table className="tbl"><thead><tr><th>Manual ↓ / Auto →</th><th className="num">Auto correct</th><th className="num">Auto incorrect</th></tr></thead>
              <tbody>{V.map((v, i) => <tr key={v}><td>{v === "partial" ? "partially correct" : v}</td><td className="num">{cm[i][0]}</td><td className="num">{cm[i][1]}</td></tr>)}</tbody></table>
          </section>
          <section className="card">
            <div className="section-h">Inter-rater agreement · {multi.length} item(s) graded by ≥2 raters</div>
            <table className="tbl"><thead><tr><th>Raters</th><th className="num">Items</th><th className="num">% agree</th><th className="num">κ</th></tr></thead>
              <tbody>
                {[...pairSeq.entries()].map(([key, p]) => { const s = cohenKappa(p.a, p.b); return <tr key={key}><td className="text-[11px]">{key}</td><td className="num">{s.n}</td><td className="num">{pct(s.po)}</td><td className="num">{k(s.kappa)}</td></tr>; })}
                {pairSeq.size > 1 && <tr className="font-semibold"><td>All pairs pooled</td><td className="num">{pooledK.n}</td><td className="num">{pct(pooledK.po)}</td><td className="num">{k(pooledK.kappa)}</td></tr>}
                {pairSeq.size === 0 && <tr><td colSpan={4} className="text-muted">Needs at least two raters on the same run.</td></tr>}
              </tbody></table>
          </section>
          <section className="card">
            <div className="section-h">Manual vs auto, by step</div>
            <table className="tbl"><thead><tr><th>Group</th><th className="num">n</th><th className="num">% agree</th><th className="num">κ</th><th className="num">partial</th></tr></thead>
              <tbody><AgreeRow label="Overall" rows={rows} />
                {group((g) => stepOf(g)).map(([kk, gs]) => <AgreeRow key={kk} label={STEP_LABEL[kk] ?? kk} rows={gs} />)}
                {group((g) => (stepOf(g) === "step2" ? variantOf(g.variant_tags) : null)).map(([kk, gs]) => <AgreeRow key={kk} label={`  Step 2 ${VARIANT_LABEL[kk] ?? kk}`} rows={gs} />)}
                {group((g) => (stepOf(g) === "step3" ? roleOf(g.variant_tags) : null)).map(([kk, gs]) => <AgreeRow key={kk} label={`  Step 3 ${kk}`} rows={gs} />)}
              </tbody></table>
          </section>
          <section className="card">
            <div className="section-h">Manual vs auto, by task type</div>
            <table className="tbl"><thead><tr><th>Type</th><th className="num">n</th><th className="num">% agree</th><th className="num">κ</th><th className="num">partial</th></tr></thead>
              <tbody>{group((g) => g.base_type).map(([kk, gs]) => <AgreeRow key={kk} label={kk} rows={gs} />)}</tbody></table>
          </section>
          <section className="card lg:col-span-2">
            <div className="section-h">Disagreements · manual vs auto ({disAuto.length}) · between raters ({disRaters.length})</div>
            <table className="tbl"><thead><tr><th>Task</th><th>Run</th><th>Rater</th><th>Manual</th><th>Auto</th><th>Harm</th><th>Type</th></tr></thead>
              <tbody>
                {disAuto.map((g) => (
                  <tr key={g.run_id + g.rater_email}><td><Link className="link" href={gradeLink(g)}>{g.task_id}</Link></td><td>{g.source} · r{g.run}</td><td>{g.rater_email}</td>
                    <td>{g.verdict}</td><td>{g.auto ? "correct" : "incorrect"}</td><td>{g.harm ?? ""}</td><td><Chip tone="warn">manual ≠ auto</Chip></td></tr>))}
                {disRaters.map(([id, gs]) => (
                  <tr key={id}><td><Link className="link" href={gradeLink(gs[0])}>{gs[0].task_id}</Link></td><td>{gs[0].source} · r{gs[0].run}</td>
                    <td colSpan={2} className="text-[11px]">{gs.map((g) => `${g.rater_email}: ${g.verdict}`).join(" · ")}</td><td>{gs[0].auto ? "correct" : "incorrect"}</td><td /><td><Chip tone="bad">raters differ</Chip></td></tr>))}
                {disAuto.length + disRaters.length === 0 && <tr><td colSpan={7} className="text-muted">No disagreements.</td></tr>}
              </tbody></table>
          </section>
        </div>
      )}
    </div>
  );
}
