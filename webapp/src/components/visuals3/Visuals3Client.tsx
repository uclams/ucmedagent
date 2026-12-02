"use client";

import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { D, int } from "@/lib/visuals3";
import { ModelPicker, V3Provider } from "./kit";
import { FigCaseMap, FigConsistency, FigFamilies, FigLookupAction, FigOverall, type FigProps } from "./ResultsFigures";
import { FigCases, FigCostTime, FigDesign, FigEffort, FigFormat, FigMemory, FigReview, FigSharedName } from "./StudyFigures";

const SECTIONS: { id: string; title: string; note: string; figures: React.ComponentType<FigProps>[] }[] = [
  { id: "methods", title: "Methods", note: "What was run and how the answer key was checked.", figures: [FigDesign, FigFormat] },
  { id: "results", title: "Results", note: "Strict pass rates for the ten configurations that completed every case three times.", figures: [FigOverall, FigLookupAction, FigCaseMap, FigFamilies, FigConsistency] },
  { id: "sample-tasks", title: "Sample tasks", note: "The individual cases discussed in the paper.", figures: [FigCases, FigSharedName] },
  { id: "trade-offs", title: "Trade-offs and harm", note: "Cost, time, reasoning effort and the clinician review.", figures: [FigCostTime, FigEffort, FigReview] },
  { id: "extension", title: "Extension", note: "The paired experiment that gave models lessons from their earlier failures.", figures: [FigMemory] },
];

export function SourceNote() {
  return (
    <section className="card px-5 py-4 text-[12.5px] leading-relaxed">
      <h2 className="mb-1 text-[13.5px] font-semibold">Where the numbers come from</h2>
      <p className="max-w-4xl text-muted">
        Every count on this page is read from one generated file, <span className="mono">src/data/visuals3.json</span>, built by{" "}
        <span className="mono">scripts/visuals3_data.py</span> from the per-run scores and the study artifacts listed below. The script stops if its totals
        disagree with the published benchmark table, the interval file or the featured-case counts. The first twelve characters of each source file&apos;s SHA-256 are shown so a figure can be matched to the data it was drawn from.
      </p>
      <div className="mt-2 grid gap-x-8 gap-y-0.5 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(D.sources).map(([name, hash]) => (
          <div key={name} className="flex justify-between gap-3">
            <span className="mono truncate">{name}</span>
            <span className="mono text-muted">{hash}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Visuals3Client() {
  let n = 0;
  return (
    <V3Provider>
      <div className="mx-auto max-w-[1080px] space-y-5">
        <PageTitle title="Paper figures"
          sub={`Thirteen figures drawn from ${int(D.design.runs_per_model * D.design.complete)} scored attempts and the follow-up experiments. Each one lists its counts and its limits, and downloads as a 300 dpi PNG, an SVG or a CSV.`}>
          <Link className="btn btn-primary" href="/keyfindings3">Key findings</Link>
          <Link className="btn" href="/results">Study results</Link>
          <button type="button" className="btn v3-noprint" onClick={() => window.print()}>Print</button>
        </PageTitle>

        <div className="v3-noprint sticky top-11 z-30 -mx-1 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-panel px-3 py-2" style={{ boxShadow: "var(--shadow-sm)" }}>
          <nav aria-label="Sections" className="flex flex-wrap items-center gap-1">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="rounded-md px-2 py-1 text-[12.5px] font-medium text-muted hover:bg-panel-2 hover:text-fg">
                {s.title} <span className="tnum text-subtle">{s.figures.length}</span>
              </a>
            ))}
          </nav>
          <div className="ml-auto"><ModelPicker /></div>
        </div>

        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24 space-y-4">
            <div className="flex flex-wrap items-baseline gap-x-3 pt-2">
              <h2 className="text-[16px] font-semibold tracking-tight">{s.title}</h2>
              <p className="text-[12.5px] text-muted">{s.note}</p>
            </div>
            {s.figures.map((Fig) => { n += 1; return <Fig key={n} num={n} />; })}
          </section>
        ))}

        <SourceNote />
      </div>
    </V3Provider>
  );
}
