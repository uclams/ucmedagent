"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import {
  COMPLETE_MODELS,
  MEMORY_META,
  REVIEW_SUMMARY,
  STUDY_DESIGN,
  VISUALS2_FIGURES,
  type PaperSection,
} from "@/lib/visuals2-data";
import { Fig1StudyDesign, Fig2FormatSensitivity } from "./MethodsFigures";
import { Fig3OverallPerformance, Fig4Consistency } from "./ResultsFigures";
import { Fig5SampleTasks, Fig7HarmSafety } from "./ClinicalFigures";
import { Fig6EfficiencyEffort, Fig8MemoryExtension, Fig9Step3Matrix } from "./TradeoffsSupplementFigures";

type FilterSection = "All" | PaperSection;

const SECTIONS: { value: FilterSection; label: string }[] = [
  { value: "All", label: "All 9 Figures" },
  { value: "Methods", label: "Methods" },
  { value: "Results", label: "Results" },
  { value: "Sample Tasks", label: "Sample Tasks" },
  { value: "Trade-offs & Harm", label: "Trade-offs & Harm" },
  { value: "Extensions", label: "Extensions" },
  { value: "Supplement", label: "Supplement" },
];

const FIGURE_COMPONENTS: Record<string, React.ComponentType> = {
  "fig-study-design": Fig1StudyDesign,
  "fig-format-sensitivity": Fig2FormatSensitivity,
  "fig-overall-performance": Fig3OverallPerformance,
  "fig-consistency": Fig4Consistency,
  "fig-sample-tasks": Fig5SampleTasks,
  "fig-efficiency-effort": Fig6EfficiencyEffort,
  "fig-harm-safety": Fig7HarmSafety,
  "fig-memory-extension": Fig8MemoryExtension,
  "fig-step3-matrix": Fig9Step3Matrix,
};

export default function Visuals2Client() {
  const [section, setSection] = useState<FilterSection>("All");
  const [activeId, setActiveId] = useState<string>(VISUALS2_FIGURES[0].id);

  const visibleFigures =
    section === "All"
      ? VISUALS2_FIGURES
      : VISUALS2_FIGURES.filter((f) => f.section === section);

  useEffect(() => {
    const els = visibleFigures
      .map((f) => document.getElementById(f.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!els.length) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-72px 0px -65% 0px", threshold: 0.05 },
    );

    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [visibleFigures]);

  const outlineGroups = Array.from(new Set(VISUALS2_FIGURES.map((f) => f.section)));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Page Title & High-Contrast Action Bar */}
      <PageTitle
        title="Paper Figures · Manuscript Edition"
        sub="Publication-grade interactive vector figures mapped directly to the UCLA MedAgentBench final write-up outline. Export any figure as 300-DPI PNG, editable SVG, raw CSV, or copy its caption."
      >
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#0f2133] px-3 text-[12px] font-semibold text-white shadow-xs transition-colors hover:bg-[#1b3552] cursor-pointer dark:bg-[#f1f5f9] dark:text-[#0f172a] dark:hover:bg-white print:hidden"
        >
          Print / Save PDF
        </button>
        <Link
          className="inline-flex h-7 items-center rounded-md border border-[#cbd5e1] bg-white px-3 text-[12px] font-medium text-[#0f172a] shadow-xs hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel print:hidden"
          href="/keyfindings2"
        >
          Key Findings v2
        </Link>
        <Link
          className="inline-flex h-7 items-center rounded-md border border-[#cbd5e1] bg-white px-3 text-[12px] font-medium text-[#0f172a] shadow-xs hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel print:hidden"
          href="/visuals"
        >
          Static PNGs (v1)
        </Link>
        <Link
          className="inline-flex h-7 items-center rounded-md border border-[#cbd5e1] bg-white px-3 text-[12px] font-medium text-[#0f172a] shadow-xs hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel print:hidden"
          href="/results"
        >
          Study Results
        </Link>
      </PageTitle>

      {/* Compact Study Telemetry Ribbon */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Primary Benchmark</div>
          <div className="mt-0.5 text-[20px] font-bold tracking-tight text-fg tnum">
            {STUDY_DESIGN.totalMainRuns.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-muted">
            {COMPLETE_MODELS.length} complete models × 425 cases × 3
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Top Strict Accuracy</div>
          <div className="mt-0.5 text-[20px] font-bold tracking-tight text-fg tnum">
            {COMPLETE_MODELS[0].overallPct.toFixed(1)}%
          </div>
          <div className="text-[11.5px] text-muted">
            Neon Med · 100% lookups · 95.9% Step 3
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Memory Experiment</div>
          <div className="mt-0.5 text-[20px] font-bold tracking-tight text-fg tnum">
            {MEMORY_META.verified.toLocaleString()}
          </div>
          <div className="text-[11.5px] text-muted">
            Paired held-out runs · 7 models · 69 patients
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Clinician Audit</div>
          <div className="mt-0.5 text-[20px] font-bold tracking-tight text-fg tnum">
            {REVIEW_SUMMARY.reviewed} Step 3 runs
          </div>
          <div className="text-[11.5px] text-muted">
            All cohorts: {REVIEW_SUMMARY.verdicts} verdicts · {REVIEW_SUMMARY.potentially_harmful} potentially harmful
          </div>
        </div>
      </div>

      {/* Paper Outline Section Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-panel px-3.5 py-2.5 print:hidden">
        <div role="group" aria-label="Filter figures by paper section" className="flex flex-wrap items-center gap-1.5">
          {SECTIONS.map((s) => {
            const active = section === s.value;
            const count =
              s.value === "All"
                ? VISUALS2_FIGURES.length
                : VISUALS2_FIGURES.filter((f) => f.section === s.value).length;
            return (
              <button
                key={s.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSection(s.value)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-[#0f2133] bg-[#0f2133] text-white dark:border-[#f1f5f9] dark:bg-[#f1f5f9] dark:text-[#0f172a]"
                    : "border-[#cbd5e1] bg-white text-[#1e293b] hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
                }`}
              >
                {s.label}
                <span className={`text-[10.5px] tnum ${active ? "opacity-80" : "text-muted"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-[11.5px] text-muted">
          Showing <strong className="text-fg tnum">{visibleFigures.length}</strong> of {VISUALS2_FIGURES.length} manuscript figures
        </span>
      </div>

      {/* Main Content: Sticky Paper-Outline Rail + Publication Figures */}
      <div className="grid items-start gap-5 lg:grid-cols-[224px_minmax(0,1fr)]">
        <aside
          aria-label="Manuscript outline navigation"
          className="card p-3.5 lg:sticky lg:top-14 print:hidden"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-rule pb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fg">
              Paper Outline
            </span>
            <span className="text-[10.5px] text-muted">9 figures</span>
          </div>
          <nav className="space-y-3">
            {outlineGroups.map((group) => {
              const items = VISUALS2_FIGURES.filter((f) => f.section === group);
              return (
                <div key={group}>
                  <div className="mb-1 px-1.5 text-[10.5px] font-bold uppercase tracking-wider text-muted">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((f) => {
                      const isCurrent = activeId === f.id && (section === "All" || section === f.section);
                      return (
                        <a
                          key={f.id}
                          href={`#${f.id}`}
                          onClick={() => {
                            if (section !== "All" && section !== f.section) {
                              setSection("All");
                            }
                            setActiveId(f.id);
                          }}
                          className={`block rounded-md px-2 py-1.5 transition-colors ${
                            isCurrent
                              ? "bg-[#0f2133] text-white dark:bg-[#f1f5f9] dark:text-[#0f172a]"
                              : "text-fg hover:bg-panel-2"
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-1.5">
                            <span className="text-[11.5px] font-semibold leading-snug">
                              Fig. {f.num} · {f.title.split(",")[0].slice(0, 28)}
                              {f.title.split(",")[0].length > 28 ? "…" : ""}
                            </span>
                          </div>
                          <div className={`mt-0.5 text-[10px] ${isCurrent ? "opacity-80" : "text-muted"}`}>
                            {f.author}
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Compact co-author checklist tip */}
          <div className="mt-4 rounded-md border border-rule bg-panel-2 p-2.5 text-[11px] text-muted leading-relaxed">
            <strong className="block text-fg mb-0.5">Export tip for manuscript</strong>
            Use <strong>PNG 300 dpi</strong> for Word/Google Docs or <strong>SVG</strong> for Illustrator/LaTeX. Interactive switches update the exported file directly.
          </div>
        </aside>

        {/* Figures Stack */}
        <div className="min-w-0 space-y-6">
          {visibleFigures.map((f) => {
            const Comp = FIGURE_COMPONENTS[f.id];
            return Comp ? <Comp key={f.id} /> : null;
          })}
        </div>
      </div>
    </div>
  );
}
