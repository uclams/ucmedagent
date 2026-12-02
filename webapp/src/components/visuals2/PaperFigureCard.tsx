"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { FigureMeta } from "@/lib/visuals2-data";
import { copyToClipboard, exportCsvRows, exportPng300Dpi, exportSvgElement } from "@/lib/svg-export";

export interface CsvExportSpec {
  headers: string[];
  rows: (string | number | null | undefined)[][];
}

interface PaperFigureCardProps {
  meta: FigureMeta;
  csv: CsvExportSpec;
  controls?: React.ReactNode;
  children: (svgRef: React.RefObject<SVGSVGElement | null>) => React.ReactNode;
  footnote?: React.ReactNode;
}

/** High-contrast neutral/ink segmented pill group respecting user button contrast preferences. */
export function PillGroup<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex flex-wrap items-center gap-1 rounded-md border border-border bg-panel-2 p-0.5"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`h-7 rounded-[5px] px-2.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? "bg-[#0f2133] text-white dark:bg-[#f1f5f9] dark:text-[#0f172a] shadow-xs"
                : "bg-white text-[#1e293b] border border-transparent hover:border-border hover:bg-white/80 dark:bg-transparent dark:text-muted dark:hover:text-fg dark:hover:bg-panel"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default function PaperFigureCard({
  meta,
  csv,
  controls,
  children,
  footnote,
}: PaperFigureCardProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const fileSlug = `fig${meta.num}-${meta.id.replace(/^fig-/, "")}`;

  async function handlePng() {
    if (!svgRef.current || pngBusy) return;
    setPngBusy(true);
    try {
      await exportPng300Dpi(svgRef.current, `${fileSlug}-300dpi.png`);
    } finally {
      setPngBusy(false);
    }
  }

  function handleSvg() {
    exportSvgElement(svgRef.current, `${fileSlug}.svg`);
  }

  function handleCsv() {
    exportCsvRows(csv.headers, csv.rows, `${fileSlug}.csv`);
  }

  async function handleCopyCaption() {
    const ok = await copyToClipboard(meta.caption);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  return (
    <figure
      id={meta.id}
      className="card scroll-mt-16 overflow-hidden transition-shadow hover:shadow-sm print:break-inside-avoid print:shadow-none"
    >
      {/* Editorial header */}
      <div className="border-b border-rule px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex h-5 items-center rounded bg-[#0f2133] px-2 font-semibold tracking-wider text-white dark:bg-[#f1f5f9] dark:text-[#0f172a]">
                FIG. {meta.num}
              </span>
              <span className="font-semibold uppercase tracking-wide text-muted">
                {meta.paperLocation}
              </span>
              <span className="text-subtle" aria-hidden>
                ·
              </span>
              <span className="rounded border border-border bg-panel-2 px-1.5 py-0.5 font-medium text-fg">
                Lead: {meta.author}
              </span>
            </div>
            <h2 className="text-[16px] font-semibold tracking-tight text-fg leading-snug">
              {meta.title}
            </h2>
            <p className="mt-1 text-[12.5px] text-muted leading-relaxed">{meta.subtitle}</p>
          </div>

          {/* Neutral high-contrast export controls */}
          <div className="flex flex-wrap items-center gap-1.5 print:hidden">
            <button
              type="button"
              onClick={handlePng}
              disabled={pngBusy}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-2.5 text-[11.5px] font-semibold text-[#0f172a] shadow-xs transition-colors hover:bg-[#f8fafc] hover:border-[#94a3b8] disabled:opacity-50 cursor-pointer dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
              title="Download publication-resolution 300-DPI PNG"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              {pngBusy ? "Saving…" : "PNG 300 dpi"}
            </button>
            <button
              type="button"
              onClick={handleSvg}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#cbd5e1] bg-white px-2.5 text-[11.5px] font-semibold text-[#0f172a] shadow-xs transition-colors hover:bg-[#f8fafc] hover:border-[#94a3b8] cursor-pointer dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
              title="Download editable vector SVG"
            >
              SVG
            </button>
            <button
              type="button"
              onClick={handleCsv}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#cbd5e1] bg-white px-2.5 text-[11.5px] font-semibold text-[#0f172a] shadow-xs transition-colors hover:bg-[#f8fafc] hover:border-[#94a3b8] cursor-pointer dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
              title="Download underlying table as CSV"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleCopyCaption}
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11.5px] font-semibold shadow-xs transition-colors cursor-pointer ${
                copied
                  ? "border-[#0f766e] bg-[#0f766e] text-white"
                  : "border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#f8fafc] hover:border-[#94a3b8] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
              }`}
              title="Copy publication-ready caption to clipboard"
            >
              {copied ? "Copied caption" : "Copy caption"}
            </button>
          </div>
        </div>

        {controls && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-rule/80 print:hidden">
            {controls}
          </div>
        )}
      </div>

      {/* Crisp publication-white figure canvas (renders identically in light/dark mode & print) */}
      <div className="bg-white px-4 py-4 sm:px-5 sm:py-5 overflow-x-auto">
        <div className="min-w-[680px]">{children(svgRef)}</div>
      </div>

      {/* Caption & deep links */}
      <figcaption className="border-t border-rule bg-panel-2/40 px-5 py-3.5 text-[12.5px] leading-relaxed text-fg">
        <p>{meta.caption}</p>
        {footnote && <div className="mt-1.5 text-[11.5px] text-muted">{footnote}</div>}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] print:hidden">
          {meta.links.map(([label, href]) => (
            <Link key={href} href={href} className="link inline-flex items-center gap-1">
              {label}
              <span aria-hidden>→</span>
            </Link>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
