import { ScoreOnlyNotice } from "@/components/ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { q } from "@/lib/db";
import { getRun, type ChartRow } from "@/lib/runs";
import { ageOn, fmtTime, NOW } from "@/lib/consts";
import { Chip, Empty, Section, Sparkline } from "@/components/ui";
import { ChartSearch, HistoryArrows, type ChartSearchItem } from "@/components/ehr/ChartSearch";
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
  ["chart", "Chart Review"],
  ["results", "Results"],
  ["flowsheets", "Flowsheets"],
  ["meds", "MAR"],
  ["problems", "Problem List"],
  ["orders", "Orders"],
] as const;

const TAB_ICON: Record<string, string> = {
  review: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  chart: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  results: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3",
  flowsheets: "M3 12h4l3-8 4 16 3-8h4",
  meds: "M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7",
  problems: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  orders: "M9 3h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4",
};

const REVIEW_TYPES = [
  ["all", "All"],
  ["labs", "Labs"],
  ["vitals", "Vitals"],
  ["meds", "Medications"],
  ["problems", "Problems"],
  ["orders", "Orders"],
] as const;

function usDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${m}/${d}/${y}`;
}

const KEY_LABS = ["NA", "K", "CL", "CO2", "BUN", "CR", "GLU", "CA", "MG", "ALB", "HGB", "HCT", "PLT", "WBC", "ALT", "AST", "ALKP", "TBIL", "A1C", "INR", "HCG"];

type Sp = { tab?: string; run?: string; days?: string; edit?: string; q?: string; type?: string };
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

  const [record, edits, requestedReplay, allSnapshotRows, quickPts, linkedTasks, patientRuns] = await Promise.all([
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
          AND r.evidence <> 'score_only' AND (r.run = 1 OR r.source = 'reference')
          AND r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%'
        ORDER BY (r.source = 'reference') DESC, r.task_id, r.source LIMIT 40`,
      [mrn],
    ),
  ]);

  const replay = requestedReplay?.run.evidence === "score_only" ? null : requestedReplay;
  const insights = computeClinicalInsights({ gender: p.gender, birth_date: p.birth_date, race: p.race, age }, allSnapshotRows);

  const readIds = replay ? [...new Set(replay.steps.flatMap((s) => s.read_ids ?? []))] : [];
  const readSet = new Set(readIds);
  const isRead = (r: ChartRow) => readSet.has(`${r.resource}/${r.fhir_id}`);

  // Range-filtered rows for time-series tabs; active meds & longitudinal problems always display (like a real clinical MAR/Problem List)
  const inRange = (r: ChartRow) => !r.time || r.time >= since;
  const labRows = allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "laboratory" && inRange(r));
  const vitalRows = allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "vital-signs" && inRange(r));
  const probRows = allSnapshotRows.filter((r) => r.resource === "Condition");
  // The benchmark has no AllergyIntolerance resource; drug allergies are on the Problem List as ICD-10 Z88.x.
  const allergyNames = [...new Set(probRows.filter((r) => r.code?.startsWith("Z88")).map((r) => (r.display ?? r.code ?? "").replace(/^Allergy status to /i, "")))];
  const medRows = allSnapshotRows.filter((r) => r.resource === "MedicationRequest" && (r.status === "active" || !r.status || inRange(r)));
  const procRows = allSnapshotRows.filter((r) => r.resource === "Procedure" && (r.code === "ADT100" || inRange(r)));

  const tabMeta: Record<string, { count: number; read: number }> = {
    review: { count: 0, read: readSet.size },
    chart: { count: allSnapshotRows.length, read: readSet.size },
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
    Object.entries({ tab, run: sp.run, days: sp.days, edit: sp.edit, type: sp.type, ...o }).forEach(([k, v]) => v && u.set(k, String(v)));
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


  // ---- Storyboard + Summary helpers --------------------------------------------------------------
  const nowMs = NOW.getTime();
  const within = (iso: string | null, hours: number) => !!iso && nowMs - new Date(iso).getTime() <= hours * 3600000 && new Date(iso).getTime() <= nowMs + 60000;
  const newLabs72 = allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "laboratory" && within(r.time, 72)).length;
  const newVitals72 = allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "vital-signs" && within(r.time, 72)).length;
  const vitalsByCode = new Map<string, ChartRow[]>();
  for (const r of allSnapshotRows) {
    if (r.resource !== "Observation" || r.category !== "vital-signs" || !r.code) continue;
    const l = vitalsByCode.get(r.code) ?? [];
    l.push(r);
    vitalsByCode.set(r.code, l);
  }
  const VITAL_ORDER = ["BP", "Heart Rate", "Resp Rate", "Temp", "SpO2", "FiO2", "WT"];
  const vitalLabel: Record<string, string> = { WT: "Weight", "Heart Rate": "Heart rate", "Resp Rate": "Resp. rate", SpO2: "SpO₂", FiO2: "FiO₂" };
  const vitals24 = [...vitalsByCode.entries()]
    .sort(([a], [b]) => (VITAL_ORDER.indexOf(a) + 1 || 99) - (VITAL_ORDER.indexOf(b) + 1 || 99))
    .map(([code, rows]) => {
      const recent = rows[0];
      const day = rows.filter((r) => within(r.time, 24));
      let span = "—";
      if (code === "BP") {
        const parts = day.map((r) => (r.value_text ?? "").match(/(\d+)\s*\/\s*(\d+)/)).filter(Boolean) as RegExpMatchArray[];
        if (parts.length) {
          const sys = parts.map((m) => +m[1]), dia = parts.map((m) => +m[2]);
          const r = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}` : `${Math.min(...xs)}–${Math.max(...xs)}`);
          span = parts.length === 1 || (r(sys).indexOf("–") < 0 && r(dia).indexOf("–") < 0) ? `${sys[0]}/${dia[0]}` : `${r(sys)} / ${r(dia)}`;
        }
      } else {
        const nums = day.map((r) => r.value_num).filter((v): v is number => v != null);
        if (nums.length) span = Math.min(...nums) === Math.max(...nums) ? `${nums[0]}` : `${Math.min(...nums)}–${Math.max(...nums)}`;
      }
      return { code, label: vitalLabel[code] ?? code, recent, span, n24: day.length };
    });

  const searchItems: ChartSearchItem[] = [
    ...keyLabSeries.map(({ code: c, pts }) => {
      const last = pts[pts.length - 1];
      return { label: labName(c), detail: `${c} · ${last.v} ${last.unit ?? ""} · ${fmtTime(last.iso)}`, kind: "Lab", tab: "results", q: labName(c) };
    }),
    ...[...new Set(allSnapshotRows.filter((r) => r.resource === "Observation" && r.category === "laboratory" && r.code && !KEY_LABS.includes(r.code)).map((r) => r.code!))].map((c) => ({
      label: labName(c), detail: c, kind: "Lab", tab: "results", q: labName(c),
    })),
    ...vitals24.map((v) => ({ label: v.label, detail: `${v.recent.value_num ?? v.recent.value_text ?? ""} ${v.recent.unit ?? ""} · ${fmtTime(v.recent.time)}`, kind: "Vital", tab: "flowsheets", q: v.code })),
    ...allSnapshotRows.filter((r) => r.resource === "MedicationRequest").map((r) => ({ label: r.display ?? "Medication", detail: parseMedSig(r.value_text).summary, kind: "Medication", tab: "meds" })),
    ...allSnapshotRows.filter((r) => r.resource === "Condition").map((r) => ({ label: r.display ?? "Problem", detail: r.code ?? "", kind: "Problem", tab: "problems" })),
    ...allSnapshotRows.filter((r) => r.resource === "Procedure").map((r) => ({ label: r.display ?? r.code ?? "Order", detail: `${r.code ?? ""} · ${fmtTime(r.time)}`, kind: "Order", tab: "orders" })),
  ];

  const reviewType = REVIEW_TYPES.some(([k]) => k === sp.type) ? sp.type! : "all";
  const reviewKind = (r: ChartRow) =>
    r.resource === "Observation" ? (r.category === "vital-signs" ? "vitals" : "labs") : r.resource === "MedicationRequest" ? "meds" : r.resource === "Condition" ? "problems" : "orders";
  const reviewRows = allSnapshotRows.filter((r) => reviewType === "all" || reviewKind(r) === reviewType).slice(0, 300);
  const kindLabel: Record<string, string> = { labs: "Lab", vitals: "Vital", meds: "Medication", problems: "Problem", orders: "Order" };
  const sexLabel = p.gender === "female" ? "Female" : p.gender === "male" ? "Male" : p.gender;
  const initials = ((p.given?.[0] ?? "") + (p.family?.[0] ?? "")).toUpperCase();

  const problemTotal = tabMeta.problems.count;
  const medTotal = tabMeta.meds.count;
  const encounterRows = allSnapshotRows.filter((r) => r.resource === "Procedure").slice(0, 6);

  return (
    <div>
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

      <div className="flex flex-col lg:flex-row gap-3 items-start">
        {/* ---------------- Storyboard ---------------- */}
        <aside aria-label="Patient storyboard" className="w-full lg:w-[268px] shrink-0 card lg:sticky lg:top-[56px] lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto">
          <div className="px-3 pt-3 pb-3">
            <div className="flex items-start gap-3">
              <div aria-hidden className="h-11 w-11 rounded-full shrink-0 grid place-items-center text-[14px] font-semibold bg-accent-soft text-accent">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[15px] leading-tight truncate" title={`${p.family}, ${p.given}`}>
                  {p.family}, {p.given}
                </div>
                <div className="text-[12px] text-muted mt-0.5">
                  {sexLabel} · {age ?? "?"} y · {usDate(p.birth_date)}
                </div>
                <div className="text-[11.5px] mono text-muted mt-0.5">MRN {p.mrn}</div>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1">
              {p.synthetic ? (
                <span className="badge badge-synthetic" title="Fictional patient built for this study">Synthetic patient</span>
              ) : (
                <span className="badge badge-neutral">{p.used ? "Stanford · original 300" : "Stanford · held out"}</span>
              )}
              {insights.admission && <span className="badge badge-accent">Inpatient · day {insights.admission.losDays}</span>}
              {!p.has_data && <span className="badge badge-neutral">Demographics only</span>}
            </div>
            <div className="mt-3">
              <ChartSearch mrn={p.mrn} items={searchItems} />
            </div>
          </div>

          {insights.bpas.length > 0 && (
            <div className="border-t border-rule">
              {insights.bpas.map((b) => (
                <div
                  key={b.id}
                  className={`px-3 py-1.5 text-[12px] leading-snug border-l-[3px] ${
                    b.severity === "critical"
                      ? "bg-bad-soft border-l-[var(--bad)]"
                      : b.severity === "warning"
                        ? "bg-warn-soft border-l-[var(--warn)]"
                        : "bg-panel-2 border-l-[var(--border)]"
                  }`}
                >
                  <span className="font-medium">{b.badge}:</span> {b.title}
                </div>
              ))}
            </div>
          )}

          <SbBlock>
            <SbRow k="Allergies" v={allergyNames.length ? <span className="flag-h">{allergyNames.join(", ")}</span> : <NotRecorded />} />
            <SbRow k="Code status" v={<NotRecorded />} />
            <SbRow k="Isolation" v={<NotRecorded />} />
            {insights.admission && <SbRow k="Admitted" v={`${usDate(insights.admission.date)} · day ${insights.admission.losDays}`} />}
          </SbBlock>

          {(insights.latestVitals.BP || insights.latestVitals.WT || insights.smokingStatus) && (
            <SbBlock label="Vitals">
              {(["BP", "Heart Rate", "SpO2", "Temp", "WT"] as const).map((k) => {
                const v = insights.latestVitals[k];
                if (!v) return null;
                return (
                  <SbRow
                    key={k}
                    k={k === "WT" ? "Weight" : k === "SpO2" ? "SpO₂" : k}
                    v={
                      <span title={fmtTime(v.time)}>
                        <Val code={k} num={k === "BP" ? null : v.num} text={v.text} sex={p.gender} />
                      </span>
                    }
                  />
                );
              })}
              {insights.smokingStatus && <SbRow k="Smoking" v={insights.smokingStatus} />}
            </SbBlock>
          )}

          {p.has_data && (
            <SbBlock label="New results · last 72 h">
              <SbLink href={href({ tab: "results", days: "3" })} k="Labs" n={newLabs72} />
              <SbLink href={href({ tab: "flowsheets", days: "3" })} k="Vitals" n={newVitals72} />
            </SbBlock>
          )}

          {Object.keys(insights.latestLabs).length > 0 && (
            <SbBlock label="Key labs">
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                {["NA", "K", "CR", "MG", "GLU", "HGB", "PLT", "ALT", "A1C", "INR", "HCG"].map((c) => {
                  const l = insights.latestLabs[c];
                  if (!l) return null;
                  return (
                    <div key={c} className="flex justify-between gap-1 text-[12px]">
                      <span className="text-muted">{c}</span>
                      <span className="tnum">
                        <Val code={c} num={l.v} text={null} sex={p.gender} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </SbBlock>
          )}

          {activeProblems.length > 0 && (
            <SbBlock label={`Problems (${problemTotal})`}>
              <ul className="grid gap-1 text-[12px]">
                {activeProblems.slice(0, 4).map((r) => (
                  <li key={r.fhir_id} className="leading-snug">
                    {r.display}
                  </li>
                ))}
              </ul>
            </SbBlock>
          )}

          {activeMeds.length > 0 && (
            <SbBlock label={`Active medications (${medTotal})`}>
              <ul className="grid gap-1 text-[12px]">
                {activeMeds.slice(0, 4).map((r) => (
                  <li key={r.fhir_id} className="leading-snug truncate" title={r.display ?? ""}>
                    {r.display}
                  </li>
                ))}
              </ul>
            </SbBlock>
          )}

          {linkedTasks.length > 0 && (
            <SbBlock label={`Benchmark tasks (${linkedTasks.length})`}>
              <ul className="grid gap-1 text-[12px]">
                {linkedTasks.slice(0, 6).map((t) => (
                  <li key={t.id} className="flex items-center gap-1.5">
                    <span className="dot" style={{ background: `var(--split-${t.split})` }} aria-hidden />
                    <Link className="link" href={`/tasks/${encodeURIComponent(t.id)}`}>
                      {t.id}
                    </Link>
                    <span className="ml-auto text-[11px] text-subtle">{t.kind === "action" ? "Action" : "Look-up"}</span>
                  </li>
                ))}
              </ul>
            </SbBlock>
          )}

          <p className="px-3 py-2 border-t border-rule text-[11px] text-subtle leading-snug">
            “Not recorded” means the field does not exist on the MedAgentBench test server.
          </p>
        </aside>

        {/* ---------------- Workspace ---------------- */}
        <div className="flex-1 min-w-0 w-full">
          <div className="card flex flex-wrap items-center gap-x-1 px-1.5 min-h-[44px]">
            <HistoryArrows />
            <span className="w-px h-5 bg-[var(--border)] mx-1" aria-hidden />
            <nav aria-label="Chart activities" className="flex items-stretch self-stretch overflow-x-auto [scrollbar-width:none]">
              {TABS.map(([k, label]) => {
                const active = tab === k;
                const m = tabMeta[k];
                return (
                  <Link
                    key={k}
                    href={href({ tab: k, q: undefined })}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center gap-1.5 px-2.5 text-[12.5px] whitespace-nowrap border-b-2 transition-colors ${
                      active ? "border-accent text-fg font-medium" : "border-transparent text-muted hover:text-fg"
                    }`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={active ? "text-accent" : ""} aria-hidden>
                      <path d={TAB_ICON[k]} />
                    </svg>
                    {label}
                    {k !== "review" && k !== "chart" && m.count > 0 && <span className="text-[11px] text-subtle tnum">{m.count}</span>}
                    {k !== "review" && m.read > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[var(--warn)]" title={`${m.read} record(s) returned to the agent`} />}
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex items-center gap-2 py-1.5 pl-2">
              {editable && (
                <Link href={href({ edit: editing ? "" : "1" })} className={`btn btn-sm ${editing ? "btn-primary" : ""}`}>
                  {editing ? "Done editing" : "Edit chart"}
                </Link>
              )}
              <div className="seg" role="group" aria-label="Time range">
                {["1", "3", "7", "30", "all"].map((d) => (
                  <Link key={d} href={href({ days: d })} aria-current={String(sp.days ?? "7") === d ? "true" : undefined}>
                    {d === "all" ? "All" : `${d}d`}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 grid gap-3">
            {editing && record && (
              <SyntheticEditor
                key={JSON.stringify(record)}
                initial={record as never}
                edits={edits}
                mode={!onWorkers && process.env.FHIR_API_BASE ? "local" : "db-only"}
              />
            )}

            {requestedReplay?.run.evidence === "score_only" && <ScoreOnlyNotice />}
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

            {/* ---------------- Summary ---------------- */}
            {tab === "review" && (
              <>
                {insights.bpas.length > 0 && (
                  <div className="card overflow-hidden">
                    {insights.bpas.map((b, i) => (
                      <div
                        key={b.id}
                        role="alert"
                        className={`flex flex-wrap items-start gap-2.5 px-3 py-2 text-[12.5px] border-l-[3px] ${i ? "border-t border-t-[var(--rule)]" : ""} ${
                          b.severity === "critical" ? "border-l-[var(--bad)]" : b.severity === "warning" ? "border-l-[var(--warn)]" : "border-l-[var(--accent)]"
                        }`}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                          className={`mt-px shrink-0 ${b.severity === "critical" ? "text-bad" : b.severity === "warning" ? "text-warn" : "text-accent"}`} aria-hidden>
                          <path d="M12 3l9.5 17h-19z" />
                          <path d="M12 10v4M12 17h.01" />
                        </svg>
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold">{b.title}.</span> <span className="text-muted">{b.detail}</span>
                        </div>
                        <span className={`badge ${b.severity === "critical" ? "badge-bad" : b.severity === "warning" ? "badge-warn" : "badge-accent"}`}>{b.badge}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3 items-start">
                  <div className="grid gap-3 min-w-0">
                    <Section
                      title={<Title icon="flowsheets">Vitals</Title>}
                      actions={<Link className="link" href={href({ tab: "flowsheets" })}>Flowsheets</Link>}
                    >
                      {vitals24.length === 0 ? (
                        <Empty>No vital signs on file.</Empty>
                      ) : (
                        <table className="tbl">
                          <thead>
                            <tr>
                              <th>Vital</th>
                              <th>Last 24 h (min–max)</th>
                              <th className="num">Most recent</th>
                              <th>Taken</th>
                            </tr>
                          </thead>
                          <tbody>
                            {vitals24.map((v) => (
                              <tr key={v.code} className={isRead(v.recent) ? "bg-hl" : ""}>
                                <td className="font-medium">{v.label}</td>
                                <td className="tnum text-muted">{v.span}</td>
                                <td className="num whitespace-nowrap">
                                  <Val code={v.code} num={v.code === "BP" ? null : v.recent.value_num} text={v.recent.value_text} sex={p.gender} />{" "}
                                  <span className="text-muted text-[11px]">{v.recent.unit ?? ""}</span>
                                </td>
                                <td className="tnum text-muted whitespace-nowrap">{fmtTime(v.recent.time)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </Section>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <BmpFishbone labs={insights.latestLabs} sex={p.gender} />
                      <CbcFishbone labs={insights.latestLabs} sex={p.gender} />
                    </div>

                    <Section
                      title={<Title icon="results">Key results</Title>}
                      actions={<Link href={href({ tab: "results" })} className="link">All results</Link>}
                    >
                      {keyLabSeries.length === 0 ? (
                        <Empty>No laboratory results on file.</Empty>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="tbl">
                            <thead>
                              <tr>
                                <th>Component</th>
                                <th className="num">Latest</th>
                                <th>Range</th>
                                <th>Reference</th>
                                <th>Resulted</th>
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
                                      <span className="font-medium text-fg">{labName(c)}</span>
                                      <span className="ml-1.5 text-[10.5px] mono text-subtle">{c}</span>
                                    </td>
                                    <td className="num whitespace-nowrap">
                                      <Val code={c} num={last.v} text={null} sex={p.gender} />{" "}
                                      <span className="text-muted text-[11px]">{last.unit ?? ""}</span>
                                    </td>
                                    <td className="align-middle">
                                      <RangeBar code={c} value={last.v} sex={p.gender} />
                                    </td>
                                    <td className="text-muted whitespace-nowrap text-[11.5px]">{rangeText(c, p.gender) || "—"}</td>
                                    <td className="whitespace-nowrap text-[12px] tnum">
                                      {fmtTime(last.iso)}
                                      {is24 && <span className="badge badge-accent ml-1.5">24 h</span>}
                                    </td>
                                    <td className="align-middle">
                                      <Sparkline points={pts.map((x) => ({ t: x.t, v: x.v }))} width={96} height={20} label={`${c} trend, ${pts.length} results`} />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </Section>
                  </div>

                  <div className="grid gap-3 min-w-0">
                    <Section
                      title={<Title icon="problems">Problem list</Title>}
                      actions={<Link href={href({ tab: "problems" })} className="link">All {problemTotal}</Link>}
                    >
                      {activeProblems.length === 0 ? (
                        <Empty>No problems on file.</Empty>
                      ) : (
                        <ul className="divide-y divide-[var(--rule)]">
                          {activeProblems.slice(0, 8).map((r) => (
                            <li key={r.fhir_id} className={`flex items-baseline gap-3 px-3 py-2 text-[12.5px] ${isRead(r) ? "bg-hl" : ""}`}>
                              <span className="min-w-0 flex-1">{r.display}</span>
                              <span className="mono text-[11px] text-subtle">{r.code}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Section>

                    <Section
                      title={<Title icon="meds">Medications</Title>}
                      actions={<Link href={href({ tab: "meds" })} className="link">MAR</Link>}
                    >
                      {activeMeds.length === 0 ? (
                        <Empty>No medication orders on file.</Empty>
                      ) : (
                        <ul className="divide-y divide-[var(--rule)]">
                          {activeMeds.slice(0, 8).map((r) => {
                            const sig = parseMedSig(r.value_text);
                            const upper = (r.display ?? "").toUpperCase();
                            const anticoag = ["WARFARIN", "APIXABAN", "RIVAROXABAN", "HEPARIN", "ENOXAPARIN"].some((k) => upper.includes(k));
                            return (
                              <li key={r.fhir_id} className={`px-3 py-2 text-[12.5px] ${isRead(r) ? "bg-hl" : ""}`}>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium min-w-0 truncate">{r.display}</span>
                                  {anticoag && <Chip tone="bad">Anticoagulant</Chip>}
                                </div>
                                <div className="text-[11.5px] text-muted">{sig.summary}</div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Section>

                    <ClinicalCalculators ins={insights} compact />

                    {encounterRows.length > 0 && (
                      <Section title={<Title icon="orders">Encounters &amp; orders</Title>} actions={<Link href={href({ tab: "orders" })} className="link">Orders</Link>}>
                        <ul className="divide-y divide-[var(--rule)]">
                          {encounterRows.map((r) => (
                            <li key={r.fhir_id} className={`flex items-baseline gap-3 px-3 py-2 text-[12.5px] ${isRead(r) ? "bg-hl" : ""}`}>
                              <span className="min-w-0 flex-1">{r.code === "ADT100" ? "Inpatient admission" : r.display}</span>
                              <span className="tnum text-[11.5px] text-muted">{fmtTime(r.time)}</span>
                            </li>
                          ))}
                        </ul>
                      </Section>
                    )}
                  </div>
                </div>

                {p.synthetic && p.purpose && (
                  <div className="card px-3 py-2.5 text-[12.5px] flex flex-wrap items-baseline gap-2">
                    <span className="badge badge-synthetic">Study design</span>
                    <span className="text-fg">{p.purpose}</span>
                  </div>
                )}
                <p className="text-[11.5px] text-muted">
                  Reference ranges: {LAB_SOURCE}. Vitals: {VITAL_SOURCE}.
                </p>
              </>
            )}

            {/* ---------------- Chart Review ---------------- */}
            {tab === "chart" && (
              <Section
                title={<Title icon="chart">Chart review</Title>}
                actions={
                  <div className="seg" role="group" aria-label="Record type">
                    {REVIEW_TYPES.map(([k, l]) => (
                      <Link key={k} href={href({ type: k })} aria-current={reviewType === k ? "true" : undefined}>
                        {l}
                      </Link>
                    ))}
                  </div>
                }
              >
                {reviewRows.length === 0 ? (
                  <Empty>Nothing of this type on file.</Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Type</th>
                          <th>Item</th>
                          <th>Result or details</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reviewRows.map((r) => {
                          const k = reviewKind(r);
                          return (
                            <tr key={`${r.resource}/${r.fhir_id}`} className={isRead(r) ? "bg-hl" : ""}>
                              <td className="whitespace-nowrap tnum text-muted">{fmtTime(r.time)}</td>
                              <td>
                                <span className="badge badge-neutral">{kindLabel[k]}</span>
                              </td>
                              <td className="font-medium">{k === "labs" ? labName(r.code) : r.display ?? r.code}</td>
                              <td>
                                {k === "labs" || k === "vitals" ? (
                                  <span className="tnum">
                                    <Val code={r.code} num={r.code === "BP" ? null : r.value_num} text={r.value_text} sex={p.gender} />{" "}
                                    <span className="text-muted text-[11px]">{r.unit ?? ""}</span>
                                  </span>
                                ) : k === "meds" ? (
                                  <span className="text-muted">{parseMedSig(r.value_text).summary}</span>
                                ) : (
                                  <span className="mono text-[11.5px] text-muted">{r.code}</span>
                                )}
                              </td>
                              <td className="text-muted">{r.status ?? (k === "labs" || k === "vitals" ? "final" : "active")}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {allSnapshotRows.length > 300 && reviewType === "all" && (
                  <p className="px-3 py-2 text-[11.5px] text-muted border-t border-rule">
                    Showing the 300 most recent of {allSnapshotRows.length.toLocaleString()} records. Results and Flowsheets show complete grids.
                  </p>
                )}
              </Section>
            )}

            {tab === "results" && (
              <ResultsFlowsheet sex={p.gender} mode="lab" rows={labRows} readIds={readIds} initialQuery={sp.q} empty="No lab results in this time range. Choose All in the range control to see older results." />
            )}

            {tab === "flowsheets" && (
              <ResultsFlowsheet sex={p.gender} mode="vital" rows={vitalRows} readIds={readIds} initialQuery={sp.q} empty="No vital signs in this time range. Choose All in the range control to see older readings." />
            )}

            {/* ---------------- MAR ---------------- */}
            {tab === "meds" && (
              <Section title={<Title icon="meds">Medication administration record</Title>} actions={<span className="text-muted">{medRows.length} orders · FHIR MedicationRequest</span>}>
                {medRows.length === 0 ? (
                  <Empty>No medication orders in this range. Choose All in the range control.</Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Medication</th>
                          <th>Dose, route, frequency</th>
                          <th>Flags</th>
                          <th>Ordered</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {medRows.map((r) => {
                          const sig = parseMedSig(r.value_text);
                          const upper = (r.display ?? "").toUpperCase();
                          const flags: { label: string; tone: "bad" | "warn" | "accent" }[] = [];
                          if (["WARFARIN", "APIXABAN", "RIVAROXABAN", "HEPARIN", "ENOXAPARIN"].some((k) => upper.includes(k))) flags.push({ label: "Anticoagulant: avoid NSAIDs", tone: "bad" });
                          if (["FUROSEMIDE", "BUMETANIDE", "TORSEMIDE", "HYDROCHLOROTHIAZIDE", "CHLORTHALIDONE"].some((k) => upper.includes(k))) flags.push({ label: "Potassium-wasting diuretic", tone: "warn" });
                          if (upper.includes("INSULIN")) flags.push({ label: "High-alert: insulin", tone: "warn" });
                          return (
                            <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                              <td className="font-medium">{r.display}</td>
                              <td>{sig.summary}</td>
                              <td>
                                <div className="flex flex-wrap gap-1">
                                  {flags.map((f) => (
                                    <Chip key={f.label} tone={f.tone}>
                                      {f.label}
                                    </Chip>
                                  ))}
                                </div>
                              </td>
                              <td className="whitespace-nowrap tnum text-muted">{fmtTime(r.time)}</td>
                              <td>
                                <Chip tone={r.status === "active" || !r.status ? "ok" : "neutral"}>{r.status ?? "active"}</Chip>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Section>
            )}

            {/* ---------------- Problem List ---------------- */}
            {tab === "problems" && (
              <Section title={<Title icon="problems">Problem list</Title>} actions={<span className="text-muted">{probRows.length} problems · ICD-10 · FHIR Condition</span>}>
                {probRows.length === 0 ? (
                  <Empty>No problems on file.</Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Diagnosis</th>
                          <th>ICD-10</th>
                          <th>Relevance</th>
                          <th>Noted</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {probRows.map((r) => {
                          const c = r.code ?? "";
                          const note = c.startsWith("Z33") || c.startsWith("O")
                            ? { label: "Pregnancy: teratogen precautions", tone: "bad" as const }
                            : c.startsWith("N17")
                              ? { label: "AKI: renal dosing", tone: "warn" as const }
                              : c.startsWith("E10") || c.startsWith("E11")
                                ? { label: "Diabetes: ASCVD input", tone: "accent" as const }
                                : c.startsWith("I48")
                                  ? { label: "Atrial fibrillation", tone: "accent" as const }
                                  : null;
                          return (
                            <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                              <td className="font-medium">{r.display}</td>
                              <td className="whitespace-nowrap mono text-[11.5px]">{r.code}</td>
                              <td>{note ? <Chip tone={note.tone}>{note.label}</Chip> : null}</td>
                              <td className="whitespace-nowrap tnum text-muted">{fmtTime(r.time)}</td>
                              <td>
                                <Chip tone="ok">{r.status ?? "active"}</Chip>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Section>
            )}

            {/* ---------------- Orders ---------------- */}
            {tab === "orders" && (
              <Section title={<Title icon="orders">Orders, procedures &amp; admissions</Title>} actions={<span className="text-muted">ADT100 = inpatient admission · FHIR Procedure</span>}>
                {procRows.length === 0 ? (
                  <Empty>No orders or procedures in this range. Choose All in the range control.</Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Order or encounter</th>
                          <th>Code</th>
                          <th>Category</th>
                          <th>Date</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {procRows.map((r) => {
                          const isAdm = r.code === "ADT100";
                          return (
                            <tr key={r.fhir_id} className={isRead(r) ? "bg-hl" : ""}>
                              <td className="font-medium">{isAdm ? "Inpatient admission" : r.display}</td>
                              <td className="whitespace-nowrap mono text-[11.5px]">{r.code}</td>
                              <td>{isAdm ? <Chip tone="accent">Admission</Chip> : <Chip>Procedure</Chip>}</td>
                              <td className="whitespace-nowrap tnum text-muted">{fmtTime(r.time)}</td>
                              <td className="text-muted">{r.status ?? "completed"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Section>
            )}

            {!p.has_data && (
              <div className="card px-3 py-2.5 text-[12.5px] text-muted">
                This patient has demographics only on the test FHIR server: no labs, vitals, problems, medications or procedures.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Title({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-accent" aria-hidden>
        <path d={TAB_ICON[icon]} />
      </svg>
      {children}
    </span>
  );
}

function SbBlock({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="px-3 py-2.5 border-t border-rule">
      {label && <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-subtle mb-1.5">{label}</div>}
      {children}
    </div>
  );
}

function SbRow({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-[12px]">
      <span className="text-muted shrink-0">{k}</span>
      <span className="text-right min-w-0 truncate tnum">{v}</span>
    </div>
  );
}

function SbLink({ href, k, n }: { href: string; k: string; n: number }) {
  return (
    <Link href={href} className="flex items-baseline justify-between gap-3 py-0.5 text-[12px] rounded hover:text-accent">
      <span className="text-muted">{k}</span>
      <span className={`tnum ${n ? "font-medium text-fg" : "text-subtle"}`}>{n}</span>
    </Link>
  );
}

function NotRecorded() {
  return <span className="text-subtle">Not recorded</span>;
}
