"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { C, D, FAMILY_COLOR, V3_CSS, copyText, saveCsv, savePng, saveSvg, type Model, type Table } from "@/lib/visuals3";

/* ---------- shared state: one highlighted configuration and one tooltip for the whole page ---------- */
interface Shared {
  pinned: string | null;
  setPinned: (key: string | null) => void;
  active: string | null;
  setHover: (key: string | null) => void;
  tip: (e: React.MouseEvent, content: React.ReactNode) => void;
  untip: () => void;
}
const Ctx = createContext<Shared>({ pinned: null, setPinned: () => {}, active: null, setHover: () => {}, tip: () => {}, untip: () => {} });
export const useShared = () => useContext(Ctx);

export function V3Provider({ children }: { children: React.ReactNode }) {
  const [pinned, setPinned] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [tipState, setTip] = useState<{ x: number; y: number; content: React.ReactNode } | null>(null);
  const tip = useCallback((e: React.MouseEvent, content: React.ReactNode) => setTip({ x: e.clientX, y: e.clientY, content }), []);
  const untip = useCallback(() => setTip(null), []);
  const value = useMemo(() => ({ pinned, setPinned, active: hover ?? pinned, setHover, tip, untip }), [pinned, hover, tip, untip]);
  const flip = typeof window !== "undefined" && tipState && tipState.x > window.innerWidth - 300;
  return (
    <Ctx.Provider value={value}>
      <style>{V3_CSS}</style>
      {children}
      {tipState && (
        <div
          role="tooltip"
          className="v3 pointer-events-none fixed z-50 max-w-[280px] rounded-md border border-border bg-panel px-2.5 py-2 text-[12px] leading-snug text-fg"
          style={{ left: flip ? undefined : tipState.x + 14, right: flip ? window.innerWidth - tipState.x + 14 : undefined, top: tipState.y + 14, boxShadow: "var(--shadow-lg)" }}
        >
          {tipState.content}
        </div>
      )}
    </Ctx.Provider>
  );
}

/** Tooltip body: a title line, then label/value rows. */
export function TipBody({ title, rows, note }: { title: string; rows?: [string, string][]; note?: string }) {
  return (
    <>
      <div className="font-semibold">{title}</div>
      {rows && (
        <div className="mt-1 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5">
          {rows.map(([k, val]) => (
            <div key={k} className="contents">
              <span className="text-muted">{k}</span>
              <span className="tnum text-right font-medium">{val}</span>
            </div>
          ))}
        </div>
      )}
      {note && <div className="mt-1 text-muted">{note}</div>}
    </>
  );
}

/** Pick one configuration to follow through every chart on the page. */
export function ModelPicker() {
  const { pinned, setPinned } = useShared();
  return (
    <label className="inline-flex items-center gap-2 text-[12.5px]">
      <span className="text-muted">Follow one configuration</span>
      <select className="input" value={pinned ?? ""} onChange={(e) => setPinned(e.target.value || null)}>
        <option value="">None</option>
        {D.models.map((m) => (
          <option key={m.key} value={m.key}>{m.short}</option>
        ))}
      </select>
    </label>
  );
}

export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([val, text]) => (
        <button key={val} type="button" aria-pressed={val === value} onClick={() => onChange(val)} className="cursor-pointer">
          {text}
        </button>
      ))}
    </div>
  );
}

/* ---------- figure frame ---------- */
export interface FrameProps {
  id: string;
  num?: number;
  title: string;
  sub: string;
  facts: string[];
  limits: string[];
  table: Table;
  links?: [string, string][];
  controls?: React.ReactNode;
  legend?: React.ReactNode;
  minWidth?: number;
  /** Key findings use the chart without the frame's footer. */
  bare?: boolean;
  children: React.ReactNode;
}

export function Frame({ id, num, title, sub, facts, limits, table, links, controls, legend, minWidth = 720, bare, children }: FrameProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const file = `medagentbench-${id}`;
  const svg = () => holder.current?.querySelector("svg") ?? null;
  async function png() {
    const el = svg();
    if (!el || busy) return;
    setBusy(true);
    try { await savePng(el, file); } finally { setBusy(false); }
  }
  async function copy() {
    if (await copyText([title, sub, "", ...facts.map((f) => `- ${f}`), "", "Limits", ...limits.map((f) => `- ${f}`)].join("\n"))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  }
  const chart = (
    <div className="overflow-x-auto" ref={holder}>
      <div style={{ minWidth }}>{children}</div>
    </div>
  );
  if (bare) {
    return (
      <div className="v3">
        {(controls || legend) && (
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">{controls}{legend}</div>
        )}
        {chart}
      </div>
    );
  }
  return (
    <figure id={id} className="v3 card scroll-mt-24 overflow-hidden print:break-inside-avoid">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 pt-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] font-semibold leading-snug text-fg">
            {num !== undefined && <span className="tnum mr-2 text-muted">{num}</span>}
            {title}
          </h3>
          <p className="mt-0.5 max-w-3xl text-[12.5px] text-muted">{sub}</p>
        </div>
        <div className="v3-noprint flex items-center gap-1.5">
          <button type="button" className="btn btn-sm" onClick={png} disabled={busy} title="300 dpi image for Word or Google Docs">{busy ? "Saving" : "PNG"}</button>
          <button type="button" className="btn btn-sm" onClick={() => { const el = svg(); if (el) saveSvg(el, file); }} title="Vector file for LaTeX or Illustrator">SVG</button>
          <button type="button" className="btn btn-sm" onClick={() => saveCsv(table, file)} title="The counts behind this figure">CSV</button>
        </div>
      </div>
      {(controls || legend) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pt-3">{controls}{legend}</div>
      )}
      <div className="px-5 pb-2 pt-3">{chart}</div>
      <figcaption className="grid gap-x-8 gap-y-3 border-t border-rule px-5 py-4 text-[12.5px] leading-relaxed md:grid-cols-[3fr_2fr]">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span className="eyebrow">Counts</span>
            <button type="button" className="v3-noprint link cursor-pointer text-[11.5px]" onClick={copy}>{copied ? "Copied" : "Copy as notes"}</button>
          </div>
          <ul className="list-disc space-y-1 pl-4 text-fg">{facts.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
        <div>
          <div className="eyebrow mb-1">Limits</div>
          <ul className="list-disc space-y-1 pl-4 text-muted">{limits.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
        <div className="v3-noprint flex flex-wrap items-center gap-x-4 gap-y-1 md:col-span-2">
          {links?.map(([label, href]) => <Link key={href} className="link" href={href}>{label}</Link>)}
          <details className="w-full">
            <summary className="cursor-pointer select-none text-muted hover:text-fg">Data table ({table.rows.length} rows)</summary>
            <div className="mt-2 max-h-80 overflow-auto rounded-md border border-rule">
              <table className="tbl tbl-dense">
                <thead><tr>{table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j} className={typeof x === "number" ? "num" : ""}>{x}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </details>
        </div>
      </figcaption>
    </figure>
  );
}

/* ---------- SVG building blocks ---------- */
export const ROW = 26;

export function Legend({ items }: { items: { label: string; color: string; shape?: "dot" | "square" | "ring" | "line" }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5">
          <svg width="12" height="12" aria-hidden>
            {it.shape === "square" ? <rect x="1" y="1" width="10" height="10" rx="2" fill={it.color} />
              : it.shape === "ring" ? <circle cx="6" cy="6" r="4" fill={C.surface} stroke={it.color} strokeWidth="2" />
              : it.shape === "line" ? <line x1="0" y1="6" x2="12" y2="6" stroke={it.color} strokeWidth="2" />
              : <circle cx="6" cy="6" r="4.5" fill={it.color} />}
          </svg>
          {it.label}
        </span>
      ))}
    </div>
  );
}

/** Configuration names down the left edge, with a hover band per row that drives the page-wide highlight. */
export function ModelRows({ models, top, width, row = ROW, children }: {
  models: Pick<Model, "key" | "short" | "family">[]; top: number; width: number; row?: number;
  children: (m: Pick<Model, "key" | "short" | "family">, y: number, i: number) => React.ReactNode;
}) {
  const { active, setHover, pinned } = useShared();
  return (
    <>
      {models.map((m, i) => {
        const y = top + i * row + row / 2;
        const on = active === m.key;
        return (
          <g key={m.key} opacity={active && !on ? 0.32 : 1} onMouseEnter={() => setHover(m.key)} onMouseLeave={() => setHover(null)}>
            <rect x={0} y={y - row / 2} width={width} height={row} fill={on ? C.band : "transparent"} data-noexport={on ? undefined : true} />
            <circle cx={7} cy={y} r={3.5} fill={FAMILY_COLOR[m.family]} />
            <text x={17} y={y + 4} fontSize={11.5} fontWeight={on || pinned === m.key ? 700 : 500} fill={C.ink}>{m.short}</text>
            {children(m, y, i)}
          </g>
        );
      })}
    </>
  );
}

/** A percentage axis for one panel: gridlines, tick labels underneath and a title on top. */
export function Panel({ x, width, top, height, title, ticks, scale, format = (t) => `${t}%`, align = "start" }: {
  x: number; width: number; top: number; height: number; title?: string; ticks: number[]; scale: (v: number) => number;
  format?: (t: number) => string; align?: "start" | "middle";
}) {
  return (
    <g>
      {title && (
        <text x={align === "middle" ? x + width / 2 : x} y={top - 10} fontSize={11} fontWeight={600} fill={C.ink2} textAnchor={align}>{title}</text>
      )}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={scale(t)} x2={scale(t)} y1={top} y2={top + height} stroke={C.grid} strokeWidth={1} />
          <text className="tn" x={scale(t)} y={top + height + 14} fontSize={10.5} fill={C.ink2} textAnchor="middle">{format(t)}</text>
        </g>
      ))}
    </g>
  );
}

export const linear = (d0: number, d1: number, r0: number, r1: number) => (val: number) => r0 + ((val - d0) / (d1 - d0)) * (r1 - r0);
