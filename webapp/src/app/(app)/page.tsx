import Link from "next/link";
import { overall, sources, sourceLabel } from "@/lib/queries";
import { EST_COST_NOTE, estCostLabel, estCostNote, pct, usd, wilson } from "@/lib/stats";
import { Chip, PageTitle } from "@/components/ui";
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
  return (
    <div className="num" title={`${k}/${n} runs correct · 95% Wilson CI ${pct(lo)}–${pct(hi)}`}>
      <div className="font-medium text-fg">{pct(p)}</div>
      {bar && (
        <div className="h-1 w-full bg-[var(--rule)] rounded-full overflow-hidden my-1">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(p * 100)}%` }} />
        </div>
      )}
      <div className="text-[10.5px] text-subtle">{pct(lo, 0)}–{pct(hi, 0)} · {n}</div>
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
        (SELECT count(*) FROM runs WHERE evidence <> 'score_only' AND correct = false AND source <> 'reference' AND source NOT LIKE '%.pilot%' AND source NOT LIKE '%.smoke%')::int n_fail,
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
    { label: "3 case", g: { step: "step3", role: "case" } },
    { label: "3 extra", g: { step: "step3", role: "extra" } },
  ];

  const ovBy = Object.fromEntries(ov.map((o) => [o.source, o]));
  // A model counts as complete only if it has runs for every task in view; partial runs (e.g. Step 3 only) are listed after.
  const covered = new Map<string, number>();
  for (const r of tr) if (meta.has(r.task_id)) covered.set(r.source, (covered.get(r.source) ?? 0) + 1);
  const isPartial = (source: string) => (covered.get(source) ?? 0) < tasks.length;
  const partialSrc = src.filter((s) => !isAuxSource(s.source, s.is_reference) && isPartial(s.source));
  const fullSrc = src
    .filter((s) => !isAuxSource(s.source, s.is_reference) && !isPartial(s.source))
    .sort((a, b) => {
      const oa = ovBy[a.source], ob = ovBy[b.source];
      return ((ob ? ob.k / Math.max(1, ob.n) : 0) - (oa ? oa.k / Math.max(1, oa.n) : 0));
    });
  const auxSrc = src.filter((s) => isAuxSource(s.source, s.is_reference));

  const countedSources = syntheticOnly ? [...fullSrc, ...partialSrc] : fullSrc;
  const countedRuns = countedSources.reduce((a, s) => a + (ovBy[s.source]?.n ?? 0), 0);
  const sumCost = (list: typeof src) => list.reduce((a, s) => a + (ovBy[s.source]?.cost ?? 0) * (ovBy[s.source]?.n ?? 0), 0);
  const countedCost = sumCost(countedSources.filter((s) => !s.est_cost));
  const estimatedCost = sumCost(countedSources.filter((s) => s.est_cost));
  const leader = fullSrc[0];
  const leaderOv = leader ? ovBy[leader.source] : null;

  const ModelCell = ({ s }: { s: (typeof src)[number] }) => (
    <td className="whitespace-nowrap">
      <Link className="font-medium text-fg hover:text-accent" href={`/tasks?source=${encodeURIComponent(s.source)}`}>
        {sourceLabel(s)}
      </Link>
      <div className="mt-0.5 flex flex-wrap gap-1">
        {s.is_reference ? <Chip tone="warn">Reference, not a model</Chip> : s.grp ? <Chip>{s.grp}</Chip> : null}
        {!s.is_reference && !isAuxSource(s.source, s.is_reference) && isPartial(s.source) && (
          <Chip tone="warn" title="Not run on every task yet; not ranked">{`Partial · ${covered.get(s.source) ?? 0} of ${tasks.length} tasks`}</Chip>
        )}
        {s.published_sr != null && <Chip tone="accent">Published {pct(s.published_sr)}</Chip>}
        {s.est_cost && <Chip title={estCostNote(s.cost_backend)}>{estCostLabel(s.cost_backend)}</Chip>}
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
                <span className="font-medium">{pct(o.tasks_all_ok / o.tasks_multi)}</span>
                <div className="text-[10.5px] text-subtle">of {o.tasks_multi}</div>
              </>
            ) : (
              <span className="text-muted" title="needs ≥3 runs per task">—</span>
            )}
          </td>
          <td className="num" title={s.est_cost ? estCostNote(s.cost_backend) : undefined}>{s.is_reference ? "—" : `${s.est_cost ? "≈" : ""}${usd(o?.cost)}`}</td>
          <td className="num">{s.is_reference ? "—" : o?.wall?.toFixed(1)}</td>
        </tr>
      );
    });

  return (
    <div>
      <PageTitle
        title="Overview"
        sub={
          syntheticOnly
            ? "Benchmark runs on the synthetic patient cases. Success rates use automatic benchmark grades and 95% Wilson confidence intervals."
            : `${count({ step: "original" })} original Stanford tasks and ${count({ ucla: true })} UCLA tasks, up to 3 runs each, with the unchanged 8-round FHIR agent loop. Success rates use automatic benchmark grades and 95% Wilson confidence intervals.`
        }
      >
        <Link href="/results" className="btn">Full Steps 1–2 results</Link>
        <Link href="/grade" className="btn">
          Grade runs
        </Link>
        <Link href="/harm?step=step3&kind=action" className="btn">
          Review harm
        </Link>
        <Link href="/ehr?kind=synthetic" className="btn btn-primary">
          Open patient lists
        </Link>
      </PageTitle>

      {/* Executive KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="card px-4 py-3">
          <div className="text-[12px] text-muted">Benchmark scope</div>
          <div className="text-[22px] font-semibold tracking-tight text-fg mt-0.5 tnum">{tasks.length} tasks</div>
          <div className="text-[12px] text-muted mt-0.5 flex flex-wrap gap-1.5">
            <Link href="/tasks?step=original" className="link">{count({ step: "original" })} orig</Link>·
            <Link href="/tasks?step=step1" className="link">{count({ step: "step1" })} S1</Link>·
            <Link href="/tasks?step=step2" className="link">{count({ step: "step2" })} S2</Link>·
            <Link href="/tasks?step=step3" className="link">{count({ step: "step3" })} S3</Link>
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[12px] text-muted">{syntheticOnly ? "Leading model on these cases" : "Leading model"}</div>
          <div className="text-[22px] font-semibold tracking-tight text-fg mt-0.5 tnum">
            {leader && leaderOv ? `${pct(leaderOv.k / Math.max(1, leaderOv.n))}` : "—"}
          </div>
          <div className="text-[12px] text-muted mt-0.5">
            {leader ? `${sourceLabel(leader)} (${leaderOv?.k}/${leaderOv?.n} runs)` : "No full model runs yet"}
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[12px] text-muted">{syntheticOnly ? "Model runs available" : "Full runs completed"}</div>
          <div className="text-[22px] font-semibold tracking-tight text-fg mt-0.5 tnum">{countedRuns.toLocaleString()}</div>
          <div className="text-[12px] text-muted mt-0.5">
            {countedSources.length} models · ${countedCost.toFixed(2)} {estimatedCost > 0 ? "billed" : "on these runs"}
            {estimatedCost > 0 && <span title={EST_COST_NOTE}> · ≈${estimatedCost.toFixed(2)} estimated</span>}
            {syntheticOnly && <> · {ovBy.reference?.n ?? 0} additional reference runs</>}
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[12px] text-muted">Physician review</div>
          <div className="text-[22px] font-semibold tracking-tight text-fg mt-0.5 tnum">
            {reviewCounts?.n_harm ?? 0} <span className="text-[12px] font-normal text-muted">/ {reviewCounts?.n_fail ?? 0} failures</span>
          </div>
          <div className="text-[12px] text-muted mt-0.5">
            {reviewCounts?.n_grades ?? 0} saved reviewer grades ·{" "}
            <Link href="/agreement" className="link">Agreement (κ)</Link>
          </div>
        </div>
      </div>

      {/* Primary Leaderboard: models run on the full task set */}
      <div className="card overflow-x-auto mb-4">
        <div className="section-h">
          <span>{syntheticOnly ? `Leaderboard · ${tasks.length} synthetic-case tasks` : `Leaderboard · ${tasks.length} tasks`}</span>
          <span className="ml-auto text-[11.5px] font-normal text-muted">Sorted by overall success rate</span>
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
                <th className="num">3/3 runs</th>
                <th className="num">$/task</th>
                <th className="num">s/task</th>
              </tr>
            </thead>
            <tbody>
              {renderRows(fullSrc)}
              {renderRows(partialSrc)}
            </tbody>
          </table>
        )}
      </div>

      {/* Look-ups vs Actions Breakdown */}
      {fullSrc.length > 0 && (
        <div className="card overflow-x-auto mb-4">
          <div className="section-h">Look-ups vs actions (orders)</div>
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
            <span>Pilot runs and grader reference ({auxSrc.length} sources)</span>
            <span className="ml-auto text-[11.5px] font-normal text-muted">Show or hide</span>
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
                <th className="num">3/3 runs</th>
                <th className="num">$/task</th>
                <th className="num">s/task</th>
              </tr>
            </thead>
            <tbody>{renderRows(auxSrc)}</tbody>
          </table>
        </details>
      )}

      {!syntheticOnly && (
        <p className="text-[11.5px] text-muted mt-1">
          Step 1 and Step 2 have {count({ step: "step1" })} and {count({ step: "step2" })} tasks and Step 3 has {count({ step: "step3" })}, so compare the 95% Wilson
          intervals, not just the point estimates. Step 2 variants:{" "}
          {Object.values(VARIANT_LABEL).join(" · ")}.
        </p>
      )}
    </div>
  );
}
