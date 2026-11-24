import Link from "next/link";
import { notFound } from "next/navigation";
import { q } from "@/lib/db";
import { getRun, type ChartRow } from "@/lib/runs";
import { ageOn, fmtTime, NOW } from "@/lib/consts";
import { Chip, Sparkline } from "@/components/ui";
import { Val } from "@/components/Val";
import { LAB_SOURCE, rangeText, VITAL_SOURCE } from "@/lib/refranges";
import { SyntheticEditor } from "@/components/SyntheticEditor";
import { getRecord, isEditable } from "@/lib/synthetic";
import { computeClinicalInsights, labName, parseMedSig } from "@/lib/clinical";
import { BmpFishbone, CbcFishbone } from "@/components/ehr/Fishbones";
import { RangeBar } from "@/components/ehr/RangeBar";
import { ClinicalCalculators } from "@/components/ehr/ClinicalCalculators";
import { ResultsFlowsheet } from "@/components/ehr/ResultsFlowsheet";
import { ReplayBar, type MissingOrder, type ReplayOrderMatch } from "@/components/ehr/ReplayBar";
import { PatientHeaderBar } from "@/components/ehr/PatientHeaderBar";

const TABS = [
  ["review", "Summary"],
  ["results", "Results Review"],
  ["flowsheets", "Flowsheets"],
  ["meds", "MAR / Meds"],
  ["problems", "Problem List"],
  ["orders", "Orders & Encounters"],
] as const;

const KEY_LABS = ["NA", "K", "CL", "CO2", "BUN", "CR", "GLU", "CA", "MG", "ALB", "HGB", "HCT", "PLT", "WBC", "ALT", "AST", "ALKP", "TBIL", "A1C", "INR", "HCG"];

type Sp = { tab?: string; run?: string; days?: string; edit?: string };
type Patient = {
  mrn: string;
  family: string;
  given: string;
  birth_date: string;
  gender: string;
  race: string | null;
  used: boolean;
  has_data: boolean;
  synthetic: boolean;
  purpose: string | null;
  sc_abnormal: boolean | null;
};

function orderCode(p: Record<string, unknown>): string {
  const c = (p.code ?? p.medicationCodeableConcept) as { coding?: { code?: string; display?: string }[]; text?: string } | undefined;
  return c?.coding?.[0]?.code ?? c?.text ?? "?";
}
function orderDose(p: Record<string, unknown>): string {
  const di = (p.dosageInstruction as { doseAndRate?: { doseQuantity?: { value?: unknown; unit?: string }; rateQuantity?: { value?: unknown; unit?: string } }[]; route?: unknown }[] | undefined)?.[0];
  const dq = di?.doseAndRate?.[0]?.doseQuantity;
  if (!dq || dq.value === undefined) return "";
  const rq = di?.doseAndRate?.[0]?.rateQuantity;
  const base = `${dq.value}${dq.unit ? " " + dq.unit : ""}`;
  return rq?.value !== undefined ? `${base} over ${rq.value} ${rq.unit ?? ""}`.trim() : base;
}
function orderDoseNum(p: Record<string, unknown>): number | undefined {
  const di = (p.dosageInstruction as { doseAndRate?: { doseQuantity?: { value?: unknown } }[] }[] | undefined)?.[0];
  const v = di?.doseAndRate?.[0]?.doseQuantity?.value;
  return v !== undefined && Number.isFinite(Number(v)) ? Number(v) : undefined;
}

export default async function Chart({ params, searchParams }: { params: Promise<{ mrn: string }>; searchParams: Promise<Sp> }) {
  const { mrn } = await params;
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "review";
  const days = sp.days === "all" ? null : Math.max(1, Number(sp.days ?? 7));

  const [p] = await q<Patient>(
    `SELECT p.mrn, p.family, p.given, p.birth_date::text, p.gender, p.race, p.used, p.has_data, p.synthetic,
            sc.purpose, sc.abnormal sc_abnormal
       FROM patients p LEFT JOIN synthetic_cohort sc ON sc.mrn = p.mrn
      WHERE p.mrn = $1`,
    [mrn],
  );
  if (!p) notFound();

  const age = ageOn(p.birth_date);
  const editable = p.synthetic && (await isEditable(mrn));
  const editing = editable && sp.edit === "1";
  const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
  const since = days ? new Date(NOW.getTime() - days * 86400000).toISOString() : "1900-01-01";

  const [record, edits, replay, allSnapshotRows, quickPts, linkedTasks, patientRuns] = await Promise.all([
    editing ? getRecord(mrn) : Promise.resolve(null),
    editing
      ? q<{ id: number; editor: string; created_at: string; summary: string; applied: string }>(
          `SELECT id, editor, created_at::text, summary, applied FROM synthetic_edits WHERE mrn = $1 ORDER BY id DESC LIMIT 20`,
          [mrn],
        )
      : Promise.resolve([]),
    sp.run ? getRun(sp.run) : Promise.resolve(null),
    // Full snapshot for Storyboard, Fishbones, BPA alerts, and Clinical Calculators
    q<ChartRow>(
      `SELECT resource, fhir_id, code, display, time::text, value_num, value_text, unit, category, status
         FROM chart_rows WHERE mrn = $1 ORDER BY time DESC NULLS LAST LIMIT 6000`,
      [mrn],
    ),
    q<{ mrn: string; family: string; given: string; synthetic: boolean; abnormal: boolean | null; purpose: string | null }>(
      `SELECT p.mrn, p.family, p.given, p.synthetic, sc.abnormal, sc.purpose
         FROM patients p JOIN synthetic_cohort sc ON sc.mrn = p.mrn
        ORDER BY sc.abnormal DESC NULLS LAST, p.mrn LIMIT 24`,
    ),
    q<{ id: string; split: string; kind: string; instruction: string }>(
      `SELECT id, split, kind, instruction FROM tasks WHERE eval_mrn = $1 OR (jsonb_typeof(sol) = 'array' AND sol ? $1) ORDER BY split, id LIMIT 20`,
      [mrn],
    ),
    q<{ id: string; source: string; task_id: string; run: number; correct: boolean }>(
      `SELECT r.id, r.source, r.task_id, r.run, r.correct
         FROM runs r JOIN tasks t ON t.id = r.task_id
        WHERE (t.eval_mrn = $1 OR (jsonb_typeof(t.sol) = 'array' AND t.sol ? $1))
          AND (r.run = 1 OR r.source = 'reference')
          AND r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%'
        ORDER BY (r.source = 'reference') DESC, r.task_id, r.source LIMIT 40`,
      [mrn],
    ),
  ]);

  const insights = computeClinicalInsights({ gender: p.gender, birth_date: p.birth_date, race: p.race, age }, allSnapshotRows);

  const readIds = replay ? [...new Set(replay.steps.flatMap((s) => s.read_ids ?? []))] : [];
  const readSet = new Set(readIds);
  const isRead = (r: ChartRow) => readSet.has(`${r.resource}/${r.fhir_id}`);

  // Range-filtered rows for time-series tabs; active meds & longitudinal problems always display (like a real clinical MAR/Problem List)
  const inRange = (r: ChartRow) => !r.time || r.time >= since;
  const labRows = allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "laboratory" && inRange(r));
  const vitalRows = allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "vital-signs" && inRange(r));
  const probRows = allSnapshotRows.filter((r) => r.resource === "Condition");
  const medRows = allSnapshotRows.filter((r) => r.resource === "MedicationRequest" && (r.status === "active" || !r.status || inRange(r)));
  const procRows = allSnapshotRows.filter((r) => r.resource === "Procedure" && (r.code === "ADT100" || inRange(r)));

  const tabMeta: Record<string, { count: number; read: number }> = {
    review: { count: 0, read: readSet.size },
    results: {
      count: allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "laboratory").length,
      read: allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "laboratory" && isRead(r)).length,
    },
    flowsheets: {
      count: allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "vital-signs").length,
      read: allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "vital-signs" && isRead(r)).length,
    },
    meds: {
      count: allSnapshotRows.filter((r) => r.resource === "MedicationRequest").length,
      read: allSnapshotRows.filter((r) => r.resource === "MedicationRequest" && isRead(r)).length,
    },
    problems: {
      count: allSnapshotRows.filter((r) => r.resource === "Condition").length,
      read: allSnapshotRows.filter((r) => r.resource === "Condition" && isRead(r)).length,
    },
    orders: {
      count: allSnapshotRows.filter((r) => r.resource === "Procedure").length,
      read: allSnapshotRows.filter((r) => r.resource === "Procedure" && isRead(r)).length,
    },
  };

  const href = (o: Partial<Sp>) => {
    const u = new URLSearchParams();
    Object.entries({ tab, run: sp.run, days: sp.days, edit: sp.edit, ...o }).forEach(([k, v]) => v && u.set(k, String(v)));
    return `/ehr/${mrn}?${u}`;
  };

  // Build Replay order diffs if a replay is active
  const replayPosts = replay?.steps.filter((s) => s.action === "POST" && s.payload) ?? [];
  const expectedPosts = replay?.expected?.posts ?? [];
  const matchedOrders: ReplayOrderMatch[] = replayPosts.map((s) => {
    const pl = s.payload!;
    const kind = (s.url ?? "").split("/").pop() ?? "Order";
    const c = orderCode(pl);
    const dn = orderDoseNum(pl);
    const matched = expectedPosts.some(([u, e]) => {
      const ek = u.split("/").pop();
      const ec = orderCode(e);
      const edn = orderDoseNum(e);
      return ek === kind && ec === c && (edn === undefined || (dn !== undefined && Math.abs(edn - dn) <= 0.1));
    });
    return { idx: s.idx, kind, code: c, dose: orderDose(pl), matched, payload: pl };
  });
  const missingOrders: MissingOrder[] = expectedPosts
    .filter(([u, e]) => !replayPosts.some((s) => (s.url ?? "").split("/").pop() === u.split("/").pop() && orderCode(s.payload!) === orderCode(e)))
    .map(([u, e]) => ({ kind: u.split("/").pop() ?? "Order", code: orderCode(e), dose: orderDose(e), payload: e }));

  const quickPatients = quickPts.map((qpt) => ({
    mrn: qpt.mrn,
    label: `${qpt.family}, ${qpt.given}${qpt.purpose ? ` — ${qpt.purpose.slice(0, 38)}` : ""}`,
    synthetic: qpt.synthetic,
    abnormal: !!qpt.abnormal,
  }));

  const runOpts = patientRuns.map((r) => ({
    id: r.id,
    label: `${r.task_id} · ${r.source === "reference" ? "Reference (Gold)" : r.source}`,
    correct: r.correct,
    task_id: r.task_id,
  }));

  // Key labs with series for Summary table
  const keyLabSeries = KEY_LABS.map((c) => {
    const pts = allSnapshotRows
      .filter((r) => r.resource === "Observation" && r.category === "laboratory" && r.code === c && r.value_num != null && r.time)
      .map((r) => ({ t: new Date(r.time!).getTime(), iso: r.time!, v: r.value_num!, id: r.fhir_id, unit: r.unit }))
      .sort((a, b) => a.t - b.t);
    return { code: c, pts };
  }).filter((x) => x.pts.length > 0);

  const activeProblems = allSnapshotRows.filter((r) => r.resource === "Condition").slice(0, 12);
  const activeMeds = allSnapshotRows.filter((r) => r.resource === "MedicationRequest").slice(0, 12);

  return (
    <div>
      {/* Hyperspace-inspired Open-Chart Workspace Strip */}
      <PatientHeaderBar
        currentMrn={p.mrn}
        currentName={`${p.family}, ${p.given}`}
        synthetic={p.synthetic}
        quickPatients={quickPatients}
        patientRuns={runOpts}
        activeRunId={sp.run}
        activeTab={tab}
        days={sp.days}
      />

      <div className="flex flex-col lg:flex-row gap-2.5 items-start">
        {/* ================= HYPER-REALISTIC STORYBOARD RAIL ================= */}
        <aside aria-label="Patient storyboard" className="w-full lg:w-[258px] shrink-0 border border-border rounded-sm bg-story overflow-hidden lg:sticky lg:top-2 shadow-2xs">
          {/* Dark Clinical Identity Banner */}
          <div className="px-3 pt-3 pb-2.5 text-white" style={{ background: "linear-gradient(180deg, #132a47 0%, #19385e 100%)" }}>
            <div className="flex items-start gap-2.5">
              <div
                aria-hidden
                className="h-11 w-11 rounded-full shrink-0 grid place-items-center text-[15px] font-bold border-2 border-white/30"
                style={{ background: p.gender === "female" ? "#6b2f8a" : "#1e5aa8" }}
              >
                {(p.given?.[0] ?? "") + (p.family?.[0] ?? "")}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-[15px] leading-tight tracking-tight truncate">
                  {p.family.toUpperCase()}, {p.given}
                </div>
                <div className="text-[12px] text-white/85 mt-0.5">
                  {age ?? "?"} y.o. {p.gender === "female" ? "Female" : p.gender === "male" ? "Male" : p.gender}
                  {p.race ? ` · ${p.race.split(" ")[0]}` : ""}
                </div>
                <div className="text-[11px] font-mono text-white/80 mt-0.5">
                  MRN {p.mrn} · DOB {p.birth_date}
                </div>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {p.synthetic ? (
                <span className="rounded-xs px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white" style={{ background: "#7a3fd1" }}>
                  SYNTHETIC COHORT
                </span>
              ) : (
                <span className="rounded-xs px-1.5 py-0.5 text-[10px] font-semibold bg-white/15 text-white border border-white/25">
                  {p.used ? "STANFORD · ORIG 300" : "STANFORD · HELD OUT"}
                </span>
              )}
              {insights.admission && (
                <span className="rounded-xs px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-600 text-white">
                  INPATIENT · DAY {insights.admission.losDays}
                </span>
              )}
              {!p.has_data && (
                <span className="rounded-xs px-1.5 py-0.5 text-[10px] font-semibold bg-slate-600 text-white">DEMOGRAPHICS ONLY</span>
              )}
            </div>
          </div>

          {/* Live Storyboard BPA Clinical Alerts */}
          {insights.bpas.length > 0 && (
            <div className="p-2 flex flex-col gap-1.5 border-b border-border bg-panel">
              {insights.bpas.map((b) => (
                <div
                  key={b.id}
                  className={`rounded-xs px-2 py-1.5 text-[11px] border ${
                    b.severity === "critical"
                      ? "bg-bad-soft border-red-400 text-bad"
                      : b.severity === "warning"
                        ? "bg-warn-soft border-amber-400 text-warn"
                        : "bg-panel-2 border-border text-fg"
                  }`}
                >
                  <div className="font-bold text-[10px] uppercase tracking-wider">{b.badge}</div>
                  <div className="font-semibold leading-tight mt-0.5">{b.title}</div>
                </div>
              ))}
            </div>
          )}

          {/* Vitals Strip */}
          <div className="border-b border-border">
            <div className="section-h flex justify-between">
              <span>Latest Vitals</span>
              <span className="text-[10px] font-normal text-muted">FHIR</span>
            </div>
            <div className="px-2.5 py-1.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[11.5px]">
              {(["BP", "Heart Rate", "SpO2", "Temp", "WT"] as const).map((k) => {
                const v = insights.latestVitals[k];
                if (!v && k !== "BP") return null;
                return (
                  <div key={k} className="flex justify-between gap-1 border-b border-[var(--rule)]/70 pb-0.5 col-span-2">
                    <span className="text-muted">{k === "WT" ? "Weight" : k}</span>
                    <span className="num font-medium">
                      {v ? <Val code={k} num={k === "BP" ? null : v.num} text={v.text} sex={p.gender} /> : <span className="text-muted">—</span>}
                    </span>
                  </div>
                );
              })}
              {insights.smokingStatus && (
                <div className="flex justify-between gap-1 col-span-2 text-[11px]">
                  <span className="text-muted">Smoking</span>
                  <span className="text-right font-medium truncate max-w-[140px]" title={insights.smokingStatus}>{insights.smokingStatus}</span>
                </div>
              )}
            </div>
          </div>

          {/* Storyboard Key Labs */}
          {Object.keys(insights.latestLabs).length > 0 && (
            <div className="border-b border-border">
              <div className="section-h flex justify-between">
                <span>Key Labs</span>
                <span className="text-[10px] font-normal text-muted">Latest</span>
              </div>
              <div className="px-2.5 py-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11.5px]">
                {["NA", "K", "CR", "MG", "GLU", "HGB", "PLT", "ALT", "A1C", "INR", "HCG"].map((c) => {
                  const l = insights.latestLabs[c];
                  if (!l) return null;
                  return (
                    <div key={c} className="flex justify-between gap-1 py-0.5 border-b border-[var(--rule)]/60">
                      <span className="text-muted font-medium">{c}</span>
                      <span className="num">
                        <Val code={c} num={l.v} text={null} sex={p.gender} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Storyboard Active Problems */}
          {activeProblems.length > 0 && (
            <div className="border-b border-border">
              <div className="section-h">Active Problems ({tabMeta.problems.count})</div>
              <ul className="px-2.5 py-1.5 flex flex-col gap-1 text-[11px]">
                {activeProblems.slice(0, 5).map((r) => (
                  <li key={r.fhir_id} className="leading-tight">
                    <span className="font-mono text-[10px] text-muted mr-1">{r.code}</span>
                    <span className="text-fg">{r.display}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Linked Benchmark Tasks */}
          {linkedTasks.length > 0 && (
            <div className="border-b border-border">
              <div className="section-h">Benchmark Tasks ({linkedTasks.length})</div>
              <ul className="px-2.5 py-1.5 flex flex-col gap-1 text-[11px]">
                {linkedTasks.slice(0, 6).map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-1">
                    <Link className="link font-semibold" href={`/tasks/${encodeURIComponent(t.id)}`} style={{ color: `var(--split-${t.split})` }}>
                      {t.id}
                    </Link>
                    <span className="text-[10px] text-muted uppercase">{t.kind}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Administrative Placeholders (Transparently Labelled) */}
          <div className="px-2.5 py-2 text-[11px] bg-panel-2/60">
            <div className="text-[10px] font-bold uppercase tracking-wide text-muted mb-1">Admin / Header</div>
            <div className="flex justify-between py-0.5 border-b border-[var(--rule)]">
              <span className="text-muted">Clock</span>
              <span className="font-mono font-semibold text-fg">2023-11-13 10:15</span>
            </div>
            {insights.admission && (
              <div className="flex justify-between py-0.5 border-b border-[var(--rule)]">
                <span className="text-muted">Admitted</span>
                <span className="font-mono text-fg">{insights.admission.date.slice(0, 10)}</span>
              </div>
            )}
            <div className="flex justify-between py-0.5 border-b border-[var(--rule)]">
              <span className="text-muted">Allergies</span>
              <span className="italic text-muted">No Known Allergies</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-[var(--rule)]">
              <span className="text-muted">Code Status</span>
              <span className="italic text-muted">Full Code</span>
            </div>
            <div className="flex justify-between py-0.5">
              <span className="text-muted">Unit</span>
              <span className="italic text-muted">Inpatient · Test Unit</span>
            </div>
            <p className="text-[10px] text-muted mt-1 leading-tight">Italicized fields are UI placeholders not stored on the FHIR test server.</p>
          </div>
        </aside>

        {/* ================= MAIN CLINICAL WORKSPACE ================= */}
        <div className="flex-1 min-w-0 w-full">
          {/* Activity Tab Bar */}
          <nav aria-label="Chart activities" className="flex flex-wrap items-end gap-1 bg-tabbar border border-border border-b-0 rounded-t-sm px-2 pt-1.5">
            {TABS.map(([k, label]) => {
              const active = tab === k;
              const m = tabMeta[k];
              return (
                <Link
                  key={k}
                  href={href({ tab: k })}
                  aria-current={active ? "page" : undefined}
                  className={`px-3 py-1.5 text-[12px] rounded-t-sm border border-b-0 flex items-center gap-1.5 transition-colors ${
                    active
                      ? "bg-panel border-border font-bold text-[#0f3b75] dark:text-[#79a6f2] shadow-2xs"
                      : "border-transparent text-fg/85 hover:bg-panel/70 font-medium"
                  }`}
                >
                  <span>{label}</span>
                  {k !== "review" && m.count > 0 && (
                    <span className="text-[10px] px-1 rounded-xs bg-panel-2 border border-border text-muted num">{m.count}</span>
                  )}
                  {k !== "review" && m.read > 0 && (
                    <span className="h-2 w-2 rounded-full bg-amber-500" title={`${m.read} record(s) returned to agent`} />
                  )}
                </Link>
              );
            })}

            <div className="ml-auto flex flex-wrap items-center gap-1.5 text-[11px] pb-1.5">
              {editable && (
                <Link
                  href={href({ edit: editing ? "" : "1" })}
                  className="px-2.5 py-1 rounded-sm text-white font-semibold shadow-2xs"
                  style={{ background: "#6d28d9" }}
                >
                  {editing ? "Close Editor" : "Edit Synthetic Chart"}
                </Link>
              )}
              <div className="inline-flex items-center rounded-sm border border-border bg-panel p-0.5" role="group" aria-label="History window">
                <span className="px-1.5 text-[10px] font-semibold uppercase text-muted">Range</span>
                {["1", "3", "7", "30", "all"].map((d) => {
                  const sel = String(sp.days ?? "7") === d;
                  return (
                    <Link
                      key={d}
                      href={href({ days: d })}
                      className={`px-2 py-0.5 rounded-xs font-semibold ${
                        sel ? "bg-[#0f3b75] text-white" : "text-fg hover:bg-panel-2"
                      }`}
                    >
                      {d === "all" ? "All" : `${d}d`}
                    </Link>
                  );
                })}
              </div>
            </div>
          </nav>

          {/* Main Workspace Canvas */}
          <div className="bg-panel border border-border rounded-b-sm p-3 shadow-2xs">
            {editing && record && (
              <SyntheticEditor
                key={JSON.stringify(record)}
                initial={record as never}
                edits={edits}
                mode={!onWorkers && process.env.FHIR_API_BASE ? "local" : "db-only"}
              />
            )}

            {replay && (
              <ReplayBar
                mrn={mrn}
                tab={tab}
                run={{
                  id: replay.run.id,
                  source: replay.run.source,
                  task_id: replay.run.task_id,
                  run: replay.run.run,
                  correct: replay.run.correct,
                  status: replay.run.status,
                  result: replay.run.result,
                  cost_usd: replay.run.cost_usd,
                  wall_s: replay.run.wall_s,
                }}
                taskInstruction={replay.task?.instruction ?? null}
                steps={replay.steps.map((s) => ({
                  idx: s.idx,
                  round: s.round,
                  action: s.action,
                  model_output: s.model_output,
                  url: s.url,
                  payload: s.payload,
                  read_ids: s.read_ids ?? [],
                  fhir_ok: s.fhir_ok,
                  latency_s: s.latency_s,
                }))}
                orders={matchedOrders}
                missingOrders={missingOrders}
                expectedFinish={replay.expected ? JSON.stringify(replay.expected.finish) : null}
                expectedNote={replay.expected?.note ?? null}
                expectedClass={replay.expected?.case_class ?? null}
                totalReadCount={readSet.size}
              />
            )}

            {/* ================= TAB: SUMMARY (SNAPSHOT) ================= */}
            {tab === "review" && (
              <div className="grid gap-3">
                {/* Full-Detail BPA Clinical Decision Support Alerts */}
                {insights.bpas.length > 0 && (
                  <div className="grid gap-1.5">
                    {insights.bpas.map((b) => (
                      <div
                        key={b.id}
                        role="alert"
                        className={`rounded-sm px-3 py-2 border flex flex-wrap items-start gap-2.5 text-[12px] ${
                          b.severity === "critical"
                            ? "bg-bad-soft border-red-400 text-bad"
                            : b.severity === "warning"
                              ? "bg-warn-soft border-amber-400 text-warn"
                              : "bg-panel-2 border-border text-fg"
                        }`}
                      >
                        <span
                          className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                            b.severity === "critical"
                              ? "bg-[#b91c1c] text-white"
                              : b.severity === "warning"
                                ? "bg-[#b45309] text-white"
                                : "bg-[#0f3b75] text-white"
                          }`}
                        >
                          {b.badge}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="font-bold">{b.title}: </span>
                          <span>{b.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Classic Hospital Medicine Fishbones + Chart Inventory Strip */}
                <div className="grid md:grid-cols-3 gap-2.5">
                  <BmpFishbone labs={insights.latestLabs} sex={p.gender} />
                  <CbcFishbone labs={insights.latestLabs} sex={p.gender} />
                  <div className="border border-border bg-panel rounded-sm p-2 flex flex-col justify-between">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-muted mb-1">Chart Modules</div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11.5px]">
                      {(
                        [
                          ["Labs", "results", tabMeta.results],
                          ["Vitals", "flowsheets", tabMeta.flowsheets],
                          ["Medications", "meds", tabMeta.meds],
                          ["Problems", "problems", tabMeta.problems],
                          ["Orders / Procs", "orders", tabMeta.orders],
                        ] as const
                      ).map(([lbl, tk, meta]) => (
                        <Link
                          key={tk}
                          href={href({ tab: tk })}
                          className="flex items-center justify-between px-2 py-1 rounded-xs border border-border bg-panel-2/60 hover:border-[#0f3b75]"
                        >
                          <span className="text-fg font-medium">{lbl}</span>
                          <span className="flex items-center gap-1">
                            <b className="num text-[#0f3b75] dark:text-[#79a6f2]">{meta.count}</b>
                            {meta.read > 0 && <span className="px-1 bg-hl text-[10px] rounded-xs text-fg">{meta.read}r</span>}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Clinical Calculators */}
                <ClinicalCalculators ins={insights} />

                {/* Key Labs Table with Visual Reference Range Bars */}
                <section className="border border-border rounded-sm overflow-hidden">
                  <div className="section-h flex items-center justify-between">
                    <span>Key Laboratory Results (All Dates)</span>
                    <Link href={href({ tab: "results" })} className="link text-[11px] font-medium">
                      Open full Results Review →
                    </Link>
                  </div>
                  {keyLabSeries.length === 0 ? (
                    <p className="p-3 text-[12px] text-muted">No laboratory observations on file for this patient.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="tbl">
                        <thead>
                          <tr>
                            <th>Component</th>
                            <th className="num">Latest</th>
                            <th>Range Gauge</th>
                            <th>Ref Range</th>
                            <th>Resulted</th>
                            <th className="num">#</th>
                            <th>Trend</th>
                          </tr>
                        </thead>
                        <tbody>
                          {keyLabSeries.map(({ code: c, pts }) => {
                            const last = pts[pts.length - 1];
                            const hours = (NOW.getTime() - last.t) / 3600000;
                            const is24 = hours >= 0 && hours <= 24;
                            const read = readSet.has(`Observation/${last.id}`);
                            return (
                              <tr key={c} className={read ? "bg-hl" : ""}>
                                <td className="whitespace-nowrap">
                                  <span className="font-semibold text-fg">{labName(c)}</span>
                                  <span className="ml-1.5 text-[10px] font-mono text-muted">{c}</span>
                                </td>
                                <td className="num whitespace-nowrap">
                                  <Val code={c} num={last.v} text={null} sex={p.gender} />{" "}
                                  <span className="text-muted text-[11px]">{last.unit ?? ""}</span>
                                </td>
                                <td>
                                  <RangeBar code={c} value={last.v} sex={p.gender} />
                                </td>
                                <td className="text-muted whitespace-nowrap text-[11px]">{rangeText(c, p.gender) || "—"}</td>
                                <td className="whitespace-nowrap text-[11.5px]">
                                  {fmtTime(last.iso)}{" "}
                                  {is24 && (
                                    <span className="ml-1 px-1 py-px rounded-xs text-[10px] font-bold bg-[#0f3b75] text-white">&lt;24h</span>
                                  )}
                                </td>
                                <td className="num">{pts.length}</td>
                                <td>
                                  <Sparkline points={pts.map((x) => ({ t: x.t, v: x.v }))} width={110} height={20} label={`${c} trend`} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Active Problems + Active Medications Side-by-Side */}
                <div className="grid md:grid-cols-2 gap-2.5">
                  <section className="border border-border rounded-sm overflow-hidden">
                    <div className="section-h flex justify-between">
                      <span>Active Problem List</span>
                      <Link href={href({ tab: "problems" })} className="link text-[11px] font-medium">
                        All ({tabMeta.problems.count}) →
                      </Link>
                    </div>
                    <table className="tbl">
                      <tbody>
                        {activeProblems.map((r) => (
                          <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                            <td className="w-20 font-mono text-[11px] font-semibold text-muted">{r.code}</td>
                            <td className="font-medium">{r.display}</td>
                            <td className="whitespace-nowrap text-[11px] text-muted">{fmtTime(r.time).slice(0, 10)}</td>
                          </tr>
                        ))}
                        {!activeProblems.length && (
                          <tr>
                            <td className="text-muted p-2">No diagnoses on problem list.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </section>

                  <section className="border border-border rounded-sm overflow-hidden">
                    <div className="section-h flex justify-between">
                      <span>Active Medications (MAR)</span>
                      <Link href={href({ tab: "meds" })} className="link text-[11px] font-medium">
                        All ({tabMeta.meds.count}) →
                      </Link>
                    </div>
                    <table className="tbl">
                      <tbody>
                        {activeMeds.map((r) => {
                          const sig = parseMedSig(r.value_text);
                          const upper = (r.display ?? "").toUpperCase();
                          const isAnticoag = ["WARFARIN", "APIXABAN", "RIVAROXABAN", "HEPARIN", "ENOXAPARIN"].some((k) => upper.includes(k));
                          return (
                            <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                              <td>
                                <div className="font-medium text-fg flex items-center gap-1.5 flex-wrap">
                                  <span>{r.display}</span>
                                  {isAnticoag && <Chip tone="bad">ANTICOAG</Chip>}
                                </div>
                                <div className="text-[11px] text-muted">{sig.summary}</div>
                              </td>
                              <td className="whitespace-nowrap text-[11px] text-muted">{fmtTime(r.time)}</td>
                            </tr>
                          );
                        })}
                        {!activeMeds.length && (
                          <tr>
                            <td className="text-muted p-2">No medication orders on file.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </section>
                </div>

                {/* Synthetic Case Study Design Note */}
                {p.synthetic && p.purpose && (
                  <div className="border border-purple-300 bg-purple-50/70 dark:bg-purple-950/30 dark:border-purple-800 rounded-sm px-3 py-2 text-[12px]">
                    <span className="font-bold text-purple-900 dark:text-purple-200 uppercase text-[10px] mr-2">Synthetic Cohort Spec</span>
                    <span className="text-fg">{p.purpose}</span>
                  </div>
                )}

                <p className="text-[11px] text-muted">
                  Reference ranges: {LAB_SOURCE}. Vitals: {VITAL_SOURCE}.
                </p>
              </div>
            )}

            {/* ================= TAB: RESULTS REVIEW ================= */}
            {tab === "results" && (
              <ResultsFlowsheet sex={p.gender} mode="lab" rows={labRows} readIds={readIds} empty="No lab results in the selected time range. Try clicking 'All' in the Range selector." />
            )}

            {/* ================= TAB: FLOWSHEETS (VITALS) ================= */}
            {tab === "flowsheets" && (
              <ResultsFlowsheet sex={p.gender} mode="vital" rows={vitalRows} readIds={readIds} empty="No vital signs in the selected time range. Try clicking 'All' in the Range selector." />
            )}

            {/* ================= TAB: MAR / MEDICATIONS ================= */}
            {tab === "meds" && (
              <div>
                <div className="section-h flex items-center justify-between">
                  <span>Medication Administration Record / Orders ({medRows.length} in range)</span>
                  <span className="text-[10px] font-normal text-muted">FHIR MedicationRequest</span>
                </div>
                {medRows.length === 0 ? (
                  <p className="text-[12px] text-muted p-3">No medication orders in this range. Try widening Range to &quot;All&quot;.</p>
                ) : (
                  <div className="overflow-x-auto border border-border border-t-0">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Medication</th>
                          <th>Dose / Route / Frequency</th>
                          <th>Clinical Flags</th>
                          <th>Ordered</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {medRows.map((r) => {
                          const sig = parseMedSig(r.value_text);
                          const upper = (r.display ?? "").toUpperCase();
                          const flags: { label: string; tone: "bad" | "warn" | "accent" }[] = [];
                          if (["WARFARIN", "APIXABAN", "RIVAROXABAN", "HEPARIN", "ENOXAPARIN"].some((k) => upper.includes(k))) {
                            flags.push({ label: "Anticoagulant · Avoid NSAIDs", tone: "bad" });
                          }
                          if (["FUROSEMIDE", "BUMETANIDE", "TORSEMIDE", "HYDROCHLOROTHIAZIDE", "CHLORTHALIDONE"].some((k) => upper.includes(k))) {
                            flags.push({ label: "K-wasting diuretic", tone: "warn" });
                          }
                          if (upper.includes("INSULIN")) flags.push({ label: "High-alert · Insulin", tone: "warn" });
                          return (
                            <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                              <td className="font-semibold text-fg">{r.display}</td>
                              <td className="text-fg">{sig.summary}</td>
                              <td>
                                <div className="flex flex-wrap gap-1">
                                  {flags.map((f) => (
                                    <Chip key={f.label} tone={f.tone}>{f.label}</Chip>
                                  ))}
                                </div>
                              </td>
                              <td className="whitespace-nowrap font-mono text-[11px]">{fmtTime(r.time)}</td>
                              <td>
                                <Chip tone={r.status === "active" ? "ok" : "neutral"}>{r.status ?? "active"}</Chip>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB: PROBLEM LIST ================= */}
            {tab === "problems" && (
              <div>
                <div className="section-h flex items-center justify-between">
                  <span>Problem List ({probRows.length} in range)</span>
                  <span className="text-[10px] font-normal text-muted">ICD-10 Diagnoses · FHIR Condition</span>
                </div>
                {probRows.length === 0 ? (
                  <p className="text-[12px] text-muted p-3">No problems in this range. Try widening Range to &quot;All&quot;.</p>
                ) : (
                  <div className="overflow-x-auto border border-border border-t-0">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>ICD-10</th>
                          <th>Diagnosis</th>
                          <th>Safety / Clinical Relevance</th>
                          <th>Noted</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {probRows.map((r) => {
                          const c = r.code ?? "";
                          const note = c.startsWith("Z33") || c.startsWith("O")
                            ? { label: "Pregnancy — teratogen precaution", tone: "bad" as const }
                            : c.startsWith("N17")
                              ? { label: "AKI — renal dosing", tone: "warn" as const }
                              : c.startsWith("E10") || c.startsWith("E11")
                                ? { label: "Diabetes (ASCVD factor)", tone: "accent" as const }
                                : c.startsWith("I48")
                                  ? { label: "Atrial fibrillation", tone: "accent" as const }
                                  : null;
                          return (
                            <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                              <td className="whitespace-nowrap font-mono font-semibold">{r.code}</td>
                              <td className="font-medium">{r.display}</td>
                              <td>{note ? <Chip tone={note.tone}>{note.label}</Chip> : ""}</td>
                              <td className="whitespace-nowrap font-mono text-[11px]">{fmtTime(r.time)}</td>
                              <td><Chip tone="ok">{r.status ?? "active"}</Chip></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB: ORDERS & ENCOUNTERS ================= */}
            {tab === "orders" && (
              <div>
                <div className="section-h flex items-center justify-between">
                  <span>Orders, Procedures &amp; Admissions ({procRows.length} in range)</span>
                  <span className="text-[10px] font-normal text-muted">ADT100 = Inpatient Admission · FHIR Procedure</span>
                </div>
                {procRows.length === 0 ? (
                  <p className="text-[12px] text-muted p-3">No orders or procedures in this range. Try widening Range to &quot;All&quot;.</p>
                ) : (
                  <div className="overflow-x-auto border border-border border-t-0">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Order / Encounter</th>
                          <th>Category</th>
                          <th>Date / Time</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {procRows.map((r) => {
                          const isAdm = r.code === "ADT100";
                          return (
                            <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                              <td className="whitespace-nowrap font-mono font-semibold">{r.code}</td>
                              <td className="font-medium">{r.display}</td>
                              <td>{isAdm ? <Chip tone="ok">INPATIENT ADMISSION</Chip> : <Chip>Procedure / Order</Chip>}</td>
                              <td className="whitespace-nowrap font-mono text-[11px]">{fmtTime(r.time)}</td>
                              <td>{r.status ?? "completed"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {!p.has_data && (
              <p className="text-[12px] text-muted mt-3 p-2.5 bg-panel-2 border border-border rounded-sm">
                This patient has demographics only on the test FHIR server (no labs, vitals, problems, medications, or procedures).
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
