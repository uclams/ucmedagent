import Link from "next/link";
import { overall, sources, sourceLabel } from "@/lib/queries";
import { pct, usd, wilson } from "@/lib/stats";
import { Chip } from "@/components/ui";
import { q } from "@/lib/db";
import { roleOf, stepOf, variantOf, STEP_SHORT, VARIANT_LABEL } from "@/lib/tags";

type TR = { source: string; task_id: string; n: number; k: number };
type TM = { id: string; split: string; kind: string; variant_tags: string[] };

const isAuxSource = (source: string, isRef: boolean) =>
  isRef || /\.(?:pilot|smoke|dbg|test)$/.test(source);

function Rate({ k, n, bar }: { k: number; n: number; bar?: boolean }) {
  if (!n) return <span className="text-muted">—</span>;
  const p = k / n;
  const [lo, hi] = wilson(k, n);
  const barColor = p >= 0.7 ? "#15803d" : p >= 0.45 ? "#0f3b75" : "#b91c1c";
  return (
    <div className="num" title={`${k}/${n} runs correct · 95% Wilson CI ${pct(lo)}–${pct(hi)}`}>
      <div className="font-semibold text-fg">{pct(p)}</div>
      {bar && (
        <div className="h-1 w-full bg-[var(--rule)] rounded-full overflow-hidden my-0.5">
          <div className="h-full rounded-full" style={{ width: `${Math.round(p * 100)}%`, background: barColor }} />
        </div>
      )}
      <div className="text-[10px] text-muted">{pct(lo, 0)}–{pct(hi, 0)} · {n}</div>
    </div>
  );
}

export default async function Overview() {
  const syntheticOnly = process.env.MAB_DATASET === "synthetic";
  const [src, ov, tr, tasks, [reviewCounts]] = await Promise.all([
    sources(),
    overall(),
    q<TR>(`SELECT source, task_id, count(*)::int n, sum(correct::int)::int k FROM runs GROUP BY 1,2`),
    q<TM>(`SELECT id, split, kind, variant_tags FROM tasks`),
    q<{ n_fail: number; n_harm: number; n_grades: number }>(
      `SELECT
        (SELECT count(*) FROM runs WHERE correct = false AND source <> 'reference' AND source NOT LIKE '%.pilot%' AND source NOT LIKE '%.smoke%')::int n_fail,
        (SELECT count(DISTINCT run_id) FROM harm_ratings)::int n_harm,
        (SELECT count(*) FROM manual_grades)::int n_grades`,
    ),
  ]);

  const meta = new Map(tasks.map((t) => [t.id, { step: stepOf(t), variant: variantOf(t.variant_tags), role: roleOf(t.variant_tags), kind: t.kind }]));
  type G = { step?: string; variant?: string; role?: string; kind?: string; ucla?: boolean };
  const agg = (s: string, g: G) =>
    tr
      .filter((r) => {
        const m = meta.get(r.task_id);
        if (r.source !== s || !m) return false;
        return (
          (!g.step || m.step === g.step) &&
          (!g.variant || m.variant === g.variant) &&
          (!g.role || m.role === g.role) &&
          (!g.kind || m.kind === g.kind) &&
          (!g.ucla || m.step !== "original")
        );
      })
      .reduce((a, r) => ({ n: a.n + r.n, k: a.k + r.k }), { n: 0, k: 0 });
  const count = (g: G) =>
    tasks.filter((t) => {
      const m = meta.get(t.id)!;
      return (!g.step || m.step === g.step) && (!g.variant || m.variant === g.variant) && (!g.role || m.role === g.role) && (!g.ucla || m.step !== "original");
    }).length;

  const COLS: { label: string; sub?: string; g: G; group?: boolean; bar?: boolean }[] = [
    { label: "Overall", g: {}, group: true, bar: true },
    { label: "Original 300", g: { step: "original" }, group: true, bar: true },
    { label: "All UCLA", sub: `${count({ ucla: true })} tasks`, g: { ucla: true }, group: true, bar: true },
    { label: "Step 1", sub: "new patients", g: { step: "step1" }, group: true },
    { label: "Step 2", sub: "reworded", g: { step: "step2" }, group: true },
    { label: "2A", sub: "team", g: { step: "step2", variant: "A_team" } },
    { label: "2B", sub: "abbrev", g: { step: "step2", variant: "B_abbrev" } },
    { label: "2C", sub: "identifier", g: { step: "step2", variant: "C_identifier" } },
    { label: "Step 3", sub: "novel", g: { step: "step3" }, group: true, bar: true },
    { label: "3 core", g: { step: "step3", role: "core" } },
    { label: "3 ctrl", g: { step: "step3", role: "control" } },
    { label: "3 extra", g: { step: "step3", role: "extra" } },
  ];

  const ovBy = Object.fromEntries(ov.map((o) => [o.source, o]));
  const fullSrc = src
    .filter((s) => !isAuxSource(s.source, s.is_reference))
    .sort((a, b) => {
      const oa = ovBy[a.source], ob = ovBy[b.source];
      return ((ob ? ob.k / Math.max(1, ob.n) : 0) - (oa ? oa.k / Math.max(1, oa.n) : 0));
    });
  const auxSrc = src.filter((s) => isAuxSource(s.source, s.is_reference));

  const totalFullRuns = fullSrc.reduce((a, s) => a + (ovBy[s.source]?.n ?? 0), 0);
  const totalFullCost = fullSrc.reduce((a, s) => a + (ovBy[s.source]?.cost ?? 0) * (ovBy[s.source]?.n ?? 0), 0);
  const leader = fullSrc[0];
  const leaderOv = leader ? ovBy[leader.source] : null;

  const ModelCell = ({ s }: { s: (typeof src)[number] }) => (
    <td className="whitespace-nowrap">
      <Link className="link font-semibold" href={`/tasks?source=${encodeURIComponent(s.source)}`}>
        {sourceLabel(s)}
      </Link>
      <div className="mt-0.5 flex flex-wrap gap-1">
        {s.is_reference ? <Chip tone="warn">reference · not a model</Chip> : s.grp ? <Chip>{s.grp}</Chip> : null}
        {s.published_sr != null && <Chip tone="accent">paper {pct(s.published_sr)}</Chip>}
      </div>
    </td>
  );

  const renderRows = (list: typeof src) =>
    list.map((s) => {
      const o = ovBy[s.source];
      return (
        <tr key={s.source}>
          <ModelCell s={s} />
          {COLS.map((c) => (
            <td key={c.label}>
              <Rate {...agg(s.source, c.g)} bar={c.bar && !s.is_reference} />
            </td>
          ))}
          <td className="num">
            {o && o.tasks_multi ? (
              <>
                <span className="font-semibold">{pct(o.tasks_all_ok / o.tasks_multi)}</span>
                <div className="text-[10px] text-muted">of {o.tasks_multi}</div>
              </>
            ) : (
              <span className="text-muted" title="needs ≥3 runs per task">—</span>
            )}
          </td>
          <td className="num">{s.is_reference ? "—" : usd(o?.cost)}</td>
          <td className="num">{s.is_reference ? "—" : o?.wall?.toFixed(1)}</td>
        </tr>
      );
    });

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2 mb-3">
        <div>
          <h1 className="text-[17px] font-bold tracking-tight">MedAgentBench-UCLA Evaluation Overview</h1>
          <p className="text-[12px] text-muted">
            {syntheticOnly
              ? "Study workspace with synthetic patient cases and their benchmark runs. Success rates use Wilson 95% confidence intervals."
              : "300 original Stanford tasks + 91 UCLA extension tasks (3 runs each, unchanged 8-step FHIR loop). Success rates shown with Wilson 95% CIs."}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Link href="/ehr?kind=synthetic" className="btn btn-primary">
            Open Clinical EHR →
          </Link>
          <Link href="/harm?step=step3&kind=action" className="btn">
            Harm Review ({reviewCounts?.n_harm ?? 0}/{reviewCounts?.n_fail ?? 0})
          </Link>
          <Link href="/grade" className="btn">
            Blind Grading ({reviewCounts?.n_grades ?? 0})
          </Link>
        </div>
      </div>

      {/* Executive KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3">
        <div className="card p-2.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Benchmark Scope</div>
          <div className="text-[20px] font-bold text-fg mt-0.5">{tasks.length} tasks</div>
          <div className="text-[11px] text-muted mt-0.5 flex flex-wrap gap-1.5">
            <Link href="/tasks?step=original" className="link">{count({ step: "original" })} orig</Link>·
            <Link href="/tasks?step=step1" className="link">{count({ step: "step1" })} S1</Link>·
            <Link href="/tasks?step=step2" className="link">{count({ step: "step2" })} S2</Link>·
            <Link href="/tasks?step=step3" className="link">{count({ step: "step3" })} S3</Link>
          </div>
        </div>
        <div className="card p-2.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-muted">{syntheticOnly ? "Leading Model on These Cases" : "Leading Full Model"}</div>
          <div className="text-[20px] font-bold text-ok mt-0.5">
            {leader && leaderOv ? `${pct(leaderOv.k / Math.max(1, leaderOv.n))}` : "—"}
          </div>
          <div className="text-[11px] text-muted mt-0.5">
            {leader ? `${sourceLabel(leader)} (${leaderOv?.k}/${leaderOv?.n} runs)` : "No full model runs yet"}
          </div>
        </div>
        <div className="card p-2.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-muted">{syntheticOnly ? "Model Runs Available" : "Full Runs Completed"}</div>
          <div className="text-[20px] font-bold text-fg mt-0.5">{totalFullRuns.toLocaleString()}</div>
          <div className="text-[11px] text-muted mt-0.5">
            {fullSrc.length} models · ${totalFullCost.toFixed(2)} total API spend
          </div>
        </div>
        <div className="card p-2.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Physician Review</div>
          <div className="text-[20px] font-bold text-warn mt-0.5">
            {reviewCounts?.n_harm ?? 0} <span className="text-[12px] font-normal text-muted">/ {reviewCounts?.n_fail ?? 0} failures</span>
          </div>
          <div className="text-[11px] text-muted mt-0.5">
            {reviewCounts?.n_grades ?? 0} blind grades ·{" "}
            <Link href="/agreement" className="link">Agreement κ →</Link>
          </div>
        </div>
      </div>

      {/* Primary Leaderboard: Full 391-task Evaluation Models */}
      <div className="card overflow-x-auto mb-3">
        <div className="section-h flex items-center justify-between">
          <span>{syntheticOnly ? `Synthetic Case Leaderboard (${tasks.length} tasks)` : "Full Evaluation Leaderboard (391 tasks × 3 runs = 1,173 runs / model)"}</span>
          <span className="text-[10px] font-normal text-muted">Sorted by overall accuracy</span>
        </div>
        {fullSrc.length === 0 ? (
          <div className="p-3 bg-warn-soft text-warn text-[12px]">
            No full model runs loaded yet. Run <code>scripts/run.py</code> + <code>scripts/export_web.py</code> or upload JSONL on{" "}
            <Link className="link" href="/data">Import / Export</Link>.
          </div>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>Model</th>
                {COLS.map((c) => (
                  <th key={c.label} className={`num ${c.group ? "" : "font-normal"}`}>
                    {c.label}
                    {c.sub && <div className="text-[10px] font-normal text-muted">{c.sub}</div>}
                  </th>
                ))}
                <th className="num">3/3 Consist.</th>
                <th className="num">$/task</th>
                <th className="num">s/task</th>
              </tr>
            </thead>
            <tbody>{renderRows(fullSrc)}</tbody>
          </table>
        )}
      </div>

      {/* Look-ups vs Actions Breakdown */}
      {fullSrc.length > 0 && (
        <div className="card overflow-x-auto mb-3">
          <div className="section-h">Look-ups vs Clinical Actions (Orders){syntheticOnly ? "" : " — Full Models"}</div>
          <table className="tbl">
            <thead>
              <tr>
                <th>Model</th>
                {["original", "step1", "step2", "step3"].map((st) => (
                  <th key={st} colSpan={2} className="text-center">
                    {STEP_SHORT[st]}
                  </th>
                ))}
              </tr>
              <tr>
                <th />
                {["original", "step1", "step2", "step3"].flatMap((st) => [
                  <th key={st + "l"} className="num font-normal">Look-up</th>,
                  <th key={st + "a"} className="num font-normal">Action</th>,
                ])}
              </tr>
            </thead>
            <tbody>
              {fullSrc.map((s) => (
                <tr key={s.source}>
                  <ModelCell s={s} />
                  {["original", "step1", "step2", "step3"].flatMap((st) => [
                    <td key={st + "l"}><Rate {...agg(s.source, { step: st, kind: "lookup" })} /></td>,
                    <td key={st + "a"}><Rate {...agg(s.source, { step: st, kind: "action" })} /></td>,
                  ])}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Collapsible Pilot & Reference Section */}
      {auxSrc.length > 0 && (
        <details className="card overflow-x-auto mb-2">
          <summary className="section-h cursor-pointer select-none flex items-center justify-between">
            <span>Pilot Runs (10-task checks) &amp; Grader Reference ({auxSrc.length} sources)</span>
            <span className="text-[10px] font-normal text-muted">Show / hide</span>
          </summary>
          <table className="tbl">
            <thead>
              <tr>
                <th>Source</th>
                {COLS.map((c) => (
                  <th key={c.label} className={`num ${c.group ? "" : "font-normal"}`}>
                    {c.label}
                  </th>
                ))}
                <th className="num">3/3 Consist.</th>
                <th className="num">$/task</th>
                <th className="num">s/task</th>
              </tr>
            </thead>
            <tbody>{renderRows(auxSrc)}</tbody>
          </table>
        </details>
      )}

      {!syntheticOnly && (
        <p className="text-[11px] text-muted mt-1">
          With 30–31 tasks per UCLA split, read 95% Wilson CIs carefully; Step 2 B (abbreviations) drops every model by 13–20 pts. Variant key:{" "}
          {Object.values(VARIANT_LABEL).join(" · ")}.
        </p>
      )}
    </div>
  );
}
