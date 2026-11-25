"use client";
import { useMemo, useState } from "react";
import { criticalFlag, LAB_META, labName, labPanel, PANEL_ORDER, type LabPanel } from "@/lib/clinical";
import { fmtTime } from "@/lib/consts";
import { bpFlag, LAB_SOURCE, range, rangeText, VITAL_SOURCE } from "@/lib/refranges";
import type { ChartRow } from "@/lib/runs";

type Props = {
  sex: string;
  mode: "lab" | "vital";
  rows: ChartRow[];
  readIds: string[];
  empty: string;
  initialQuery?: string;
};

function TrendChart({
  code,
  unit,
  sex,
  points,
}: {
  code: string;
  unit: string | null;
  sex: string;
  points: { t: number; iso: string; v: number; read: boolean }[];
}) {
  const ref = range(code, sex);
  if (points.length === 0) return null;
  const W = 540;
  const H = 132;
  const padL = 44;
  const padR = 16;
  const padT = 14;
  const padB = 26;

  const vals = points.map((p) => p.v);
  if (ref?.lo != null) vals.push(ref.lo);
  if (ref?.hi != null) vals.push(ref.hi);
  const vMin0 = Math.min(...vals);
  const vMax0 = Math.max(...vals);
  const vSpan = Math.max(0.2, vMax0 - vMin0);
  const vMin = vMin0 - vSpan * 0.14;
  const vMax = vMax0 + vSpan * 0.14;

  const tMin = points[0].t;
  const tMax = points[points.length - 1].t;
  const sx = (t: number) => (tMax === tMin ? (padL + W - padR) / 2 : padL + ((t - tMin) / (tMax - tMin)) * (W - padL - padR));
  const sy = (v: number) => padT + ((vMax - v) / (vMax - vMin)) * (H - padT - padB);

  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`).join(" ");
  const bandTop = ref?.hi != null ? sy(ref.hi) : padT;
  const bandBot = ref?.lo != null ? sy(ref.lo) : H - padB;

  return (
    <div className="rounded-md border border-border bg-panel p-3 my-1">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-[11px]">
        <span className="font-semibold text-fg">
          {labName(code)} <span className="mono font-normal text-muted">{code}</span>
          {unit ? <span className="font-normal text-muted"> · {unit}</span> : null}
          <span className="font-normal text-muted"> · {points.length} result{points.length > 1 ? "s" : ""}</span>
        </span>
        <span className="text-muted">
          Reference: {rangeText(code, sex) || "none"} · Latest:{" "}
          <b className="text-fg">
            {points[points.length - 1].v} {unit ?? ""}
          </b>{" "}
          ({fmtTime(points[points.length - 1].iso)})
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[640px] h-[136px]" role="img" aria-label={`${code} historical trend`}>
        {/* Reference green shaded band */}
        {ref && (ref.lo != null || ref.hi != null) && (
          <rect
            x={padL}
            y={Math.min(bandTop, bandBot)}
            width={W - padL - padR}
            height={Math.max(2, Math.abs(bandBot - bandTop))}
            fill="color-mix(in srgb, var(--ok) 14%, transparent)"
          />
        )}
        {ref?.hi != null && (
          <>
            <line x1={padL} y1={sy(ref.hi)} x2={W - padR} y2={sy(ref.hi)} stroke="var(--ok)" strokeDasharray="3 3" strokeWidth="1" opacity="0.7" />
            <text x={padL - 5} y={sy(ref.hi) + 3} textAnchor="end" className="fill-[var(--muted)] text-[9px]">{ref.hi}</text>
          </>
        )}
        {ref?.lo != null && (
          <>
            <line x1={padL} y1={sy(ref.lo)} x2={W - padR} y2={sy(ref.lo)} stroke="var(--ok)" strokeDasharray="3 3" strokeWidth="1" opacity="0.7" />
            <text x={padL - 5} y={sy(ref.lo) + 3} textAnchor="end" className="fill-[var(--muted)] text-[9px]">{ref.lo}</text>
          </>
        )}
        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="var(--border)" strokeWidth="1" />
        <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--border)" strokeWidth="1" />
        {/* Data line */}
        {points.length > 1 && <path d={path} fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" />}
        {/* Points */}
        {points.map((p, idx) => {
          const f = criticalFlag(code, p.v, sex);
          const fill = f === "HH" || f === "H" ? "var(--flag-h)" : f === "LL" || f === "L" ? "var(--flag-l)" : "var(--accent)";
          return (
            <g key={idx}>
              <title>{`${p.v} ${unit ?? ""} at ${fmtTime(p.iso)}${f ? ` (${f})` : ""}${p.read ? " [Read by agent]" : ""}`}</title>
              {p.read && <circle cx={sx(p.t)} cy={sy(p.v)} r="7" fill="var(--hl)" stroke="var(--warn)" strokeWidth="1" />}
              <circle cx={sx(p.t)} cy={sy(p.v)} r="3.5" fill={fill} stroke="var(--panel)" strokeWidth="1.5" />
              {points.length <= 10 && (
                <text x={sx(p.t)} y={sy(p.v) - 7} textAnchor="middle" className="fill-[var(--fg)] text-[9px] font-semibold">
                  {p.v}
                </text>
              )}
            </g>
          );
        })}
        {/* X-axis start/end labels */}
        <text x={padL} y={H - 8} textAnchor="start" className="fill-[var(--muted)] text-[9px]">{fmtTime(points[0].iso).slice(5)}</text>
        {points.length > 1 && (
          <text x={W - padR} y={H - 8} textAnchor="end" className="fill-[var(--muted)] text-[9px]">
            {fmtTime(points[points.length - 1].iso).slice(5)}
          </text>
        )}
      </svg>
    </div>
  );
}

export function ResultsFlowsheet({ sex, mode, rows, readIds, empty, initialQuery }: Props) {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [abnormalOnly, setAbnormalOnly] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [collapsedPanels, setCollapsedPanels] = useState<Record<string, boolean>>({});

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const isRead = (r: ChartRow) => readSet.has(`${r.resource}/${r.fhir_id}`);

  const times = useMemo(() => [...new Set(rows.map((r) => r.time ?? ""))].sort().reverse().slice(0, 18), [rows]);

  const cellMap = useMemo(() => {
    const m = new Map<string, ChartRow>();
    const tSet = new Set(times);
    for (const r of rows) {
      if (tSet.has(r.time ?? "")) m.set(`${r.code}|${r.time}`, r);
    }
    return m;
  }, [rows, times]);

  const grouped = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    const byCode = new Map<string, ChartRow[]>();
    for (const r of rows) {
      const c = r.code ?? "?";
      const list = byCode.get(c) ?? [];
      list.push(r);
      byCode.set(c, list);
    }

    const codeRows = [...byCode.entries()]
      .filter(([c, list]) => {
        if (qLower && !c.toLowerCase().includes(qLower) && !labName(c).toLowerCase().includes(qLower)) return false;
        if (readOnly && !list.some((r) => readSet.has(`${r.resource}/${r.fhir_id}`))) return false;
        if (abnormalOnly) {
          const hasAb = list.some((r) => (c === "BP" ? !!bpFlag(r.value_text) : !!criticalFlag(c, r.value_num, sex)));
          if (!hasAb) return false;
        }
        return true;
      })
      .sort(([a], [b]) => (LAB_META[a]?.order ?? 99) - (LAB_META[b]?.order ?? 99) || a.localeCompare(b));

    if (mode === "vital") {
      return [{ panel: "Vital Signs & Anthropometrics" as string, items: codeRows }];
    }
    const panelMap = new Map<LabPanel, [string, ChartRow[]][]>();
    for (const entry of codeRows) {
      const p = labPanel(entry[0]);
      const arr = panelMap.get(p) ?? [];
      arr.push(entry);
      panelMap.set(p, arr);
    }
    return PANEL_ORDER.filter((p) => panelMap.has(p)).map((p) => ({ panel: p as string, items: panelMap.get(p)! }));
  }, [rows, query, abnormalOnly, readOnly, mode, sex, readSet]);

  if (!rows.length) return <p className="text-[12px] text-muted p-3">{empty}</p>;

  const togglePanel = (p: string) => setCollapsedPanels((prev) => ({ ...prev, [p]: !prev[p] }));

  return (
    <div>
      {/* Clinical Flowsheet Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2 mb-3 text-[12px]">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={mode === "lab" ? "Filter results (potassium, CR, HGB…)" : "Filter vital signs"}
          className="input w-72"
          aria-label="Filter components"
        />
        <label className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border bg-panel cursor-pointer select-none">
          <input type="checkbox" className="accent-[var(--accent)]" checked={abnormalOnly} onChange={(e) => setAbnormalOnly(e.target.checked)} />
          Abnormal only
        </label>
        {readIds.length > 0 && (
          <label className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border bg-panel cursor-pointer select-none">
            <input type="checkbox" className="accent-[var(--accent)]" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} />
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-hl border border-[var(--warn)]/50" aria-hidden />
            Read by agent ({readIds.length})
          </label>
        )}
        <span className="ml-auto text-[11.5px] text-muted">
          {times.length} collection time{times.length !== 1 ? "s" : ""}, newest first · select a row to graph it
        </span>
      </div>

      {grouped.length === 0 ? (
        <p className="text-[12.5px] text-muted p-4 card">No results match these filters.</p>
      ) : (
        <div className="overflow-x-auto card">
          <table className="tbl tbl-grid tbl-dense">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 min-w-[240px]">Component</th>
                <th className="whitespace-nowrap min-w-[96px]">Reference</th>
                {times.map((t) => (
                  <th key={t} className="num whitespace-nowrap min-w-[84px]">
                    <div className="text-fg">{fmtTime(t).slice(5, 10)}</div>
                    <div className="text-[10.5px] font-normal text-subtle">{fmtTime(t).slice(11, 16)}</div>
                  </th>
                ))}
                <th className="w-full" aria-hidden />
              </tr>
            </thead>
            <tbody>
              {grouped.map(({ panel, items }) => {
                const isCollapsed = !!collapsedPanels[panel];
                return (
                  <PanelSection
                    key={panel}
                    panel={panel}
                    items={items}
                    times={times}
                    sex={sex}
                    mode={mode}
                    cellMap={cellMap}
                    isRead={isRead}
                    isCollapsed={isCollapsed}
                    onToggle={() => togglePanel(panel)}
                    expandedCode={expandedCode}
                    onToggleCode={(c) => setExpandedCode((prev) => (prev === c ? null : c))}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[11.5px] text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span><span className="flag-h">H</span> high · <span className="flag-l">L</span> low · <span className="flag-crit">!!</span> critical</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-hl border border-[var(--warn)]/50" aria-hidden /> returned to the agent in the replayed run</span>
        <span>Ranges: {mode === "vital" ? VITAL_SOURCE : LAB_SOURCE}.</span>
      </p>
    </div>
  );
}

function PanelSection({
  panel,
  items,
  times,
  sex,
  mode,
  cellMap,
  isRead,
  isCollapsed,
  onToggle,
  expandedCode,
  onToggleCode,
}: {
  panel: string;
  items: [string, ChartRow[]][];
  times: string[];
  sex: string;
  mode: "lab" | "vital";
  cellMap: Map<string, ChartRow>;
  isRead: (r: ChartRow) => boolean;
  isCollapsed: boolean;
  onToggle: () => void;
  expandedCode: string | null;
  onToggleCode: (c: string) => void;
}) {
  return (
    <>
      <tr>
        <td colSpan={times.length + 3} className="!p-0 !bg-panel-2">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!isCollapsed}
            className="w-full text-left px-2 h-7 font-semibold text-[12px] text-fg flex items-center gap-1.5 cursor-pointer"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`text-muted transition-transform ${isCollapsed ? "-rotate-90" : ""}`} aria-hidden>
              <path d="M6 9l6 6 6-6" />
            </svg>
            {panel}
            <span className="font-normal text-subtle">{items.length}</span>
          </button>
        </td>
      </tr>
      {!isCollapsed &&
        items.map(([c, list]) => {
          const unit = list.find((r) => r.unit)?.unit ?? null;
          const numericPts = list
            .filter((r) => r.value_num != null && r.time)
            .map((r) => ({ t: new Date(r.time!).getTime(), iso: r.time!, v: r.value_num!, read: isRead(r) }))
            .sort((a, b) => a.t - b.t);
          const isExp = expandedCode === c && numericPts.length > 0;

          return (
            <ComponentRow
              key={c}
              code={c}
              unit={unit}
              times={times}
              sex={sex}
              mode={mode}
              cellMap={cellMap}
              isRead={isRead}
              numericPts={numericPts}
              isExpanded={isExp}
              onToggle={() => numericPts.length > 0 && onToggleCode(c)}
            />
          );
        })}
    </>
  );
}

function ComponentRow({
  code,
  unit,
  times,
  sex,
  mode,
  cellMap,
  isRead,
  numericPts,
  isExpanded,
  onToggle,
}: {
  code: string;
  unit: string | null;
  times: string[];
  sex: string;
  mode: "lab" | "vital";
  cellMap: Map<string, ChartRow>;
  isRead: (r: ChartRow) => boolean;
  numericPts: { t: number; iso: string; v: number; read: boolean }[];
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const fullName = mode === "lab" ? labName(code) : code;
  return (
    <>
      <tr className={numericPts.length > 0 ? "cursor-pointer" : ""} onClick={onToggle}>
        <th scope="row" className="sticky left-0 z-10 !font-normal !text-[12.5px] !bg-panel">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-medium text-fg">{fullName}</span>
              {fullName !== code && <span className="ml-1.5 text-[10.5px] mono text-subtle">{code}</span>}
              {unit && <span className="ml-1 text-[11px] text-subtle">{unit}</span>}
            </div>
            {numericPts.length > 0 && (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${isExpanded ? "text-accent" : "text-subtle"}`} aria-label={isExpanded ? "Hide trend" : "Show trend"}>
                <path d="M3 17l6-6 4 4 8-8" />
              </svg>
            )}
          </div>
        </th>
        <td className="text-muted whitespace-nowrap text-[11.5px]">{rangeText(code, sex) || "—"}</td>
        {times.map((t) => {
          const r = cellMap.get(`${code}|${t}`);
          if (!r) return <td key={t} className="num text-subtle/60"></td>;
          const f = code === "BP" ? bpFlag(r.value_text) : criticalFlag(code, r.value_num, sex);
          const read = isRead(r);
          const cellBg = read ? "bg-hl" : "";
          const shown = r.value_num ?? r.value_text ?? "";
          return (
            <td key={t} className={`num whitespace-nowrap ${cellBg}`}>
              <span className={f === "HH" || f === "H" ? "flag-h" : f === "LL" || f === "L" ? "flag-l" : ""}>
                {shown}
                {f && (f === "HH" || f === "LL" ? <span className="flag-crit ml-1">!!{f[0]}</span> : <span className="ml-0.5 text-[10.5px]">{f}</span>)}
              </span>
            </td>
          );
        })}
        <td aria-hidden />
      </tr>
      {isExpanded && (
        <tr>
          <td colSpan={times.length + 3} className="!bg-panel">
            <TrendChart code={code} unit={unit} sex={sex} points={numericPts} />
          </td>
        </tr>
      )}
    </>
  );
}
