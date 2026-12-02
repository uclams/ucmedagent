"use client";

import { useState } from "react";
import PaperFigureCard, { PillGroup } from "./PaperFigureCard";
import { COMPLETE_MODELS, VISUALS2_FIGURES, fmtPct } from "@/lib/visuals2-data";

type PerfMode = "overview" | "dumbbell" | "splits";
type ConsMode = "both" | "all" | "step3";

const FAMILY_COLOR: Record<string, string> = {
  gemini: "#1D5AC0",
  claude: "#0F766E",
  gpt: "#B45309",
  open: "#64748B",
};

function heatColor(pct: number): { bg: string; fg: string } {
  if (pct >= 92) return { bg: "#0F766E", fg: "#FFFFFF" };
  if (pct >= 82) return { bg: "#CCFBF1", fg: "#115E59" };
  if (pct >= 70) return { bg: "#E0F2FE", fg: "#075985" };
  if (pct >= 55) return { bg: "#FEF3C7", fg: "#92400E" };
  return { bg: "#FEE2E2", fg: "#991B1B" };
}

/**
 * Figure 3 — Overall Benchmark Accuracy, 4-Cohort Matrix & Look-ups vs Actions Dumbbell
 */
export function Fig3OverallPerformance() {
  const meta = VISUALS2_FIGURES[2];
  const [mode, setMode] = useState<PerfMode>("overview");
  const [hovered, setHovered] = useState<string | null>(null);

  const csv = {
    headers: [
      "model",
      "overall_passed",
      "overall_n",
      "overall_pct",
      "ci95_low",
      "ci95_high",
      "original_pct",
      "step1_pct",
      "step2_pct",
      "step3_pct",
      "lookup_passed",
      "lookup_n",
      "lookup_pct",
      "action_passed",
      "action_n",
      "action_pct",
    ],
    rows: COMPLETE_MODELS.map((m) => [
      m.label,
      m.overallPassed,
      m.overallN,
      m.overallPct.toFixed(2),
      m.ciLow.toFixed(2),
      m.ciHigh.toFixed(2),
      ((100 * m.original.passed) / m.original.n).toFixed(2),
      ((100 * m.new_patient.passed) / m.new_patient.n).toFixed(2),
      ((100 * m.reworded.passed) / m.reworded.n).toFixed(2),
      ((100 * m.novel.passed) / m.novel.n).toFixed(2),
      m.lookup.passed,
      m.lookup.n,
      ((100 * m.lookup.passed) / m.lookup.n).toFixed(2),
      m.action.passed,
      m.action.n,
      ((100 * m.action.passed) / m.action.n).toFixed(2),
    ]),
  };

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      controls={
        <>
          <PillGroup
            label="Performance view mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "overview", label: "Overall + 95% CI & Action Gap" },
              { value: "dumbbell", label: "Look-ups vs Actions" },
              { value: "splits", label: "4-Cohort Matrix" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#1D5AC0]" />Gemini</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#0F766E]" />Claude</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" />GPT-6.2</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" />Open-weight</span>
          </div>
        </>
      }
    >
      {(svgRef) => {
        if (mode === "dumbbell") {
          const leftX = 210;
          const plotW = 550;
          const sx = (p: number) => leftX + (p / 100) * plotW;
          return (
            <svg
              ref={svgRef}
              viewBox="0 0 920 412"
              className="block h-auto w-full select-none"
              role="img"
              aria-label="Dumbbell chart comparing read-only lookup accuracy versus clinical write-action accuracy across 10 complete models"
            >
              <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
                READ-ONLY LOOK-UPS (n = 672) VS CLINICAL WRITE ACTIONS (n = 603)
              </text>
              <text x="904" y="22" fontSize="10.5" fill="#64748B" textAnchor="end">
                Every configuration drops 4.4 to 33.7 pp on write actions
              </text>

              {/* Legend */}
              <circle cx="24" cy="44" r="5" fill="#1D5AC0" />
              <text x="35" y="48" fontSize="11" fontWeight="600" fill="#0F2133">Look-ups (GET &amp; FINISH)</text>
              <circle cx="192" cy="44" r="5" fill="#B42318" />
              <text x="203" y="48" fontSize="11" fontWeight="600" fill="#0F2133">Actions (POST / withhold / safety)</text>
              <line x1="406" y1="44" x2="432" y2="44" stroke="#94A3B8" strokeWidth="2.5" />
              <text x="440" y="48" fontSize="11" fill="#475569">Action gap (pp)</text>

              {[0, 20, 40, 60, 80, 100].map((t) => {
                const x = sx(t);
                return (
                  <g key={t}>
                    <line x1={x} y1={64} x2={x} y2={372} stroke="#E2E8F0" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 3"} />
                    <text x={x} y={388} fontSize="10.5" fill="#64748B" textAnchor="middle">{t}%</text>
                  </g>
                );
              })}

              {COMPLETE_MODELS.map((m, idx) => {
                const y = 78 + idx * 30;
                const lPct = (100 * m.lookup.passed) / m.lookup.n;
                const aPct = (100 * m.action.passed) / m.action.n;
                const gap = lPct - aPct;
                const xL = sx(lPct);
                const xA = sx(aPct);
                const isHover = hovered === m.key;
                return (
                  <g
                    key={m.key}
                    onMouseEnter={() => setHovered(m.key)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    {isHover && <rect x="8" y={y - 11} width="904" height="24" rx="4" fill="#F8FAFC" data-export-ignore="true" />}
                    <text x={leftX - 14} y={y + 4} fontSize="11.5" fontWeight={idx < 4 ? "600" : "500"} fill="#0F2133" textAnchor="end">
                      {m.shortLabel}
                    </text>
                    <line x1={xA} y1={y} x2={xL} y2={y} stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
                    <circle cx={xA} cy={y} r="5.5" fill="#B42318" stroke="#FFFFFF" strokeWidth="1.2" />
                    <circle cx={xL} cy={y} r="5.5" fill="#1D5AC0" stroke="#FFFFFF" strokeWidth="1.2" />
                    <text x={xA - 10} y={y + 3.5} fontSize="10" fontWeight="700" fill="#B42318" textAnchor="end">
                      {aPct.toFixed(1)}%
                    </text>
                    <text x={xL + 10} y={y + 3.5} fontSize="10" fontWeight="700" fill="#1D5AC0" textAnchor="start">
                      {lPct.toFixed(1)}%
                    </text>
                    <text x="904" y={y + 4} fontSize="11" fontWeight="700" fill="#475569" textAnchor="end">
                      −{gap.toFixed(1)} pp
                    </text>
                  </g>
                );
              })}
              <text x="904" y="56" fontSize="10" fontWeight="700" fill="#64748B" textAnchor="end">GAP</text>
            </svg>
          );
        }

        if (mode === "splits") {
          const cols = [
            { label: "Overall", sub: "1,275", get: (m: (typeof COMPLETE_MODELS)[number]) => ({ passed: m.overallPassed, n: m.overallN }) },
            { label: "Original", sub: "900", get: (m: (typeof COMPLETE_MODELS)[number]) => m.original },
            { label: "Step 1", sub: "90", get: (m: (typeof COMPLETE_MODELS)[number]) => m.new_patient },
            { label: "Step 2", sub: "90", get: (m: (typeof COMPLETE_MODELS)[number]) => m.reworded },
            { label: "Step 3", sub: "195", get: (m: (typeof COMPLETE_MODELS)[number]) => m.novel },
            { label: "Look-ups", sub: "672", get: (m: (typeof COMPLETE_MODELS)[number]) => m.lookup },
            { label: "Actions", sub: "603", get: (m: (typeof COMPLETE_MODELS)[number]) => m.action },
          ];
          const colW = 92;
          const xStart = 216;
          return (
            <svg
              ref={svgRef}
              viewBox="0 0 920 404"
              className="block h-auto w-full select-none"
              role="img"
              aria-label="Four-cohort and lookup-action strict pass-rate matrix across all 10 complete models"
            >
              <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
                COHORT &amp; WORKLOAD BREAKDOWN ACROSS ALL 10 COMPLETE MODELS
              </text>
              <text x="904" y="22" fontSize="10.5" fill="#64748B" textAnchor="end">
                Neon Medium vs Fable on Step 3: +17.4 pp (95% CI +7.7 to +27.7)
              </text>

              {cols.map((c, ci) => {
                const cx = xStart + ci * (colW + 6) + colW / 2;
                return (
                  <g key={c.label}>
                    <text x={cx} y={50} fontSize="11" fontWeight="700" fill="#0F2133" textAnchor="middle">{c.label}</text>
                    <text x={cx} y={63} fontSize="9.5" fill="#64748B" textAnchor="middle">n = {c.sub}</text>
                  </g>
                );
              })}

              {COMPLETE_MODELS.map((m, ri) => {
                const y = 76 + ri * 31;
                return (
                  <g key={m.key}>
                    <text x={xStart - 14} y={y + 18} fontSize="11.5" fontWeight={ri < 4 ? "600" : "500"} fill="#0F2133" textAnchor="end">
                      {m.shortLabel}
                    </text>
                    {cols.map((c, ci) => {
                      const val = c.get(m);
                      const pct = (100 * val.passed) / val.n;
                      const style = heatColor(pct);
                      const x = xStart + ci * (colW + 6);
                      const isStep3Leader = ci === 4 && ri === 0;
                      return (
                        <g key={c.label}>
                          <rect
                            x={x}
                            y={y + 1}
                            width={colW}
                            height="25"
                            rx="4"
                            fill={style.bg}
                            stroke={isStep3Leader ? "#0F2133" : "#FFFFFF"}
                            strokeWidth={isStep3Leader ? 1.6 : 1}
                          />
                          <text x={x + colW / 2} y={y + 17.5} fontSize="11" fontWeight="700" fill={style.fg} textAnchor="middle">
                            {pct.toFixed(1)}%
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          );
        }

        // Default: Combined Publication Figure (Left: Overall + 95% Task CI, Right: Step 3 vs Action Profile)
        const leftX = 196;
        const barW = 356;
        const sx = (p: number) => leftX + (p / 100) * barW;
        const rightStart = 640;
        const rightW = 248;
        const sr = (p: number) => rightStart + (p / 100) * rightW;

        return (
          <svg
            ref={svgRef}
            viewBox="0 0 920 422"
            className="block h-auto w-full select-none"
            role="img"
            aria-label="Overall benchmark accuracy with 95% task-clustered confidence intervals alongside Step 3 and lookup-action breakdown for 10 complete models"
          >
            {/* Panel A header */}
            <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
              A · OVERALL STRICT ACCURACY (425 CASES × 3 = 1,275 RUNS, 95% TASK CI)
            </text>
            <text x="640" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
              B · STEP 3 &amp; LOOK-UP / ACTION
            </text>

            {/* Panel B mini-legend */}
            <circle cx="646" cy="40" r="4" fill="#1D5AC0" />
            <text x="655" y="43.5" fontSize="10" fontWeight="600" fill="#334155">Look-up</text>
            <circle cx="716" cy="40" r="4" fill="#B42318" />
            <text x="725" y="43.5" fontSize="10" fontWeight="600" fill="#334155">Action</text>
            <rect x="774" y="36" width="8" height="8" rx="1.5" fill="#B45309" transform="rotate(45 778 40)" />
            <text x="789" y="43.5" fontSize="10" fontWeight="600" fill="#334155">Step 3 (195)</text>

            {/* Axis grids */}
            {[0, 25, 50, 75, 100].map((t) => (
              <g key={`l-${t}`}>
                <line x1={sx(t)} y1={56} x2={sx(t)} y2={384} stroke="#E2E8F0" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 3"} />
                <text x={sx(t)} y={400} fontSize="10" fill="#64748B" textAnchor="middle">{t}%</text>
              </g>
            ))}
            {[0, 50, 100].map((t) => (
              <g key={`r-${t}`}>
                <line x1={sr(t)} y1={56} x2={sr(t)} y2={384} stroke="#E2E8F0" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 3"} />
                <text x={sr(t)} y={400} fontSize="10" fill="#64748B" textAnchor="middle">{t}%</text>
              </g>
            ))}

            {/* Frontier tier separator line between top 4 (>=90%) and mid/open tier */}
            <line x1="16" y1={194} x2="904" y2={194} stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />
            <text x="16" y={189} fontSize="9.5" fontWeight="700" fill="#64748B" letterSpacing="0.04em">
              FRONTIER TIER (≥90%)
            </text>
            <text x="16" y={206} fontSize="9.5" fontWeight="700" fill="#64748B" letterSpacing="0.04em">
              MID &amp; OPEN-WEIGHT TIERS
            </text>

            {COMPLETE_MODELS.map((m, idx) => {
              const y = (idx < 4 ? 70 : 88) + idx * 30;
              const col = FAMILY_COLOR[m.family] ?? "#475569";
              const xVal = sx(m.overallPct);
              const xLo = sx(m.ciLow);
              const xHi = sx(m.ciHigh);
              const lPct = (100 * m.lookup.passed) / m.lookup.n;
              const aPct = (100 * m.action.passed) / m.action.n;
              const s3Pct = (100 * m.novel.passed) / m.novel.n;
              const isHover = hovered === m.key;

              return (
                <g
                  key={m.key}
                  onMouseEnter={() => setHovered(m.key)}
                  onMouseLeave={() => setHovered(null)}
                >
                  {isHover && <rect x="8" y={y - 12} width="904" height="25" rx="4" fill="#F8FAFC" data-export-ignore="true" />}

                  {/* Model label */}
                  <text x={leftX - 12} y={y + 4} fontSize="11.2" fontWeight={idx < 2 ? "700" : "500"} fill="#0F2133" textAnchor="end">
                    {m.shortLabel}
                  </text>

                  {/* Horizontal bar */}
                  <rect x={leftX} y={y - 7.5} width={xVal - leftX} height="15" rx="2.5" fill={col} opacity={idx < 2 ? 0.92 : 0.78} />

                  {/* 95% Task CI whisker */}
                  <line x1={xLo} y1={y} x2={xHi} y2={y} stroke="#0F2133" strokeWidth="1.6" />
                  <line x1={xLo} y1={y - 4} x2={xLo} y2={y + 4} stroke="#0F2133" strokeWidth="1.4" />
                  <line x1={xHi} y1={y - 4} x2={xHi} y2={y + 4} stroke="#0F2133" strokeWidth="1.4" />

                  {/* Exact percentage readout */}
                  <text x={xHi + 7} y={y + 4} fontSize="10.8" fontWeight="700" fill="#0F2133">
                    {m.overallPct.toFixed(1)}%
                  </text>

                  {/* Panel B: Lookup <-> Action connector + Step 3 diamond */}
                  <line x1={sr(aPct)} y1={y} x2={sr(lPct)} y2={y} stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
                  <circle cx={sr(aPct)} cy={y} r="4.2" fill="#B42318" stroke="#FFFFFF" strokeWidth="1" />
                  <circle cx={sr(lPct)} cy={y} r="4.2" fill="#1D5AC0" stroke="#FFFFFF" strokeWidth="1" />
                  <rect
                    x={sr(s3Pct) - 4}
                    y={y - 4}
                    width="8"
                    height="8"
                    rx="1"
                    fill="#B45309"
                    stroke="#FFFFFF"
                    strokeWidth="1"
                    transform={`rotate(45 ${sr(s3Pct)} ${y})`}
                  />
                </g>
              );
            })}

            <text x={leftX + barW / 2} y={416} fontSize="10" fontWeight="600" fill="#475569" textAnchor="middle">
              Strict accuracy (%) with 95% task-clustered CI
            </text>
            <text x={rightStart + rightW / 2} y={416} fontSize="10" fontWeight="600" fill="#475569" textAnchor="middle">
              Subset strict accuracy (%)
            </text>
          </svg>
        );
      }}
    </PaperFigureCard>
  );
}

/**
 * Figure 4 — Repeat-Run Consistency Across Three Independent Attempts
 */
export function Fig4Consistency() {
  const meta = VISUALS2_FIGURES[3];
  const [view, setView] = useState<ConsMode>("both");
  const [hovered, setHovered] = useState<string | null>(null);

  const csv = {
    headers: [
      "model",
      "all_pass3",
      "all_pass2",
      "all_pass1",
      "all_pass0",
      "step3_pass3",
      "step3_pass2",
      "step3_pass1",
      "step3_pass0",
    ],
    rows: COMPLETE_MODELS.map((m) => [
      m.label,
      m.consistencyAll.pass3,
      m.consistencyAll.pass2,
      m.consistencyAll.pass1,
      m.consistencyAll.pass0,
      m.consistencyStep3.pass3,
      m.consistencyStep3.pass2,
      m.consistencyStep3.pass1,
      m.consistencyStep3.pass0,
    ]),
  };

  function renderPanel(
    title: string,
    total: number,
    x0: number,
    barW: number,
    getCounts: (m: (typeof COMPLETE_MODELS)[number]) => { pass3: number; pass2: number; pass1: number; pass0: number },
    showLabels: boolean,
  ) {
    return (
      <g>
        <text x={x0} y="22" fontSize="11.5" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
          {title}
        </text>
        {[0, 25, 50, 75, 100].map((t) => {
          const x = x0 + (t / 100) * barW;
          return (
            <g key={`${title}-${t}`}>
              <line x1={x} y1={58} x2={x} y2={358} stroke="#E2E8F0" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 3"} />
              <text x={x} y={374} fontSize="10" fill="#64748B" textAnchor="middle">{t}%</text>
            </g>
          );
        })}

        {COMPLETE_MODELS.map((m, idx) => {
          const y = 66 + idx * 29;
          const c = getCounts(m);
          const w3 = (c.pass3 / total) * barW;
          const wMixed = ((c.pass2 + c.pass1) / total) * barW;
          const w0 = (c.pass0 / total) * barW;
          const mixedCount = c.pass2 + c.pass1;
          const isHover = hovered === m.key;
          return (
            <g
              key={`${title}-${m.key}`}
              onMouseEnter={() => setHovered(m.key)}
              onMouseLeave={() => setHovered(null)}
            >
              {isHover && showLabels && (
                <rect x="8" y={y - 3} width="904" height="23" rx="4" fill="#F8FAFC" data-export-ignore="true" />
              )}
              {showLabels && (
                <text x={x0 - 12} y={y + 13} fontSize="11.2" fontWeight={idx < 2 ? "700" : "500"} fill="#0F2133" textAnchor="end">
                  {m.shortLabel}
                </text>
              )}
              {w3 > 0 && <rect x={x0} y={y + 1} width={w3} height="16" rx="2" fill="#0F766E" />}
              {wMixed > 0 && <rect x={x0 + w3} y={y + 1} width={wMixed} height="16" fill="#D97706" />}
              {w0 > 0 && <rect x={x0 + w3 + wMixed} y={y + 1} width={w0} height="16" rx="2" fill="#CBD5E1" />}

              {/* Crisp inner label on Pass 3/3 */}
              {w3 >= 44 && (
                <text x={x0 + 6} y={y + 12.5} fontSize="10" fontWeight="700" fill="#FFFFFF">
                  {c.pass3}/{total}
                </text>
              )}
              {/* Compact right summary */}
              <text x={x0 + barW + 7} y={y + 12.5} fontSize="10" fontWeight="600" fill="#334155">
                {fmtPct(c.pass3, total, 0)} all-3
                {barW > 360 ? ` · ${mixedCount} mixed · ${c.pass0} fail` : ""}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      controls={
        <>
          <PillGroup
            label="Consistency scope"
            value={view}
            onChange={setView}
            options={[
              { value: "both", label: "Side-by-Side (All 425 & Step 3)" },
              { value: "all", label: "All 425 Tasks" },
              { value: "step3", label: "Step 3 Novel (65 Tasks)" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" />Passed 3/3</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-[#D97706]" />Inconsistent (1–2/3)</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-[#CBD5E1]" />Failed 0/3</span>
          </div>
        </>
      }
    >
      {(svgRef) => (
        <svg
          ref={svgRef}
          viewBox="0 0 920 392"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Three-attempt task consistency across all 425 benchmark tasks and 65 Step 3 novel tasks"
        >
          {/* Legend inside SVG for standalone PNG/SVG export */}
          <rect x="196" y="34" width="10" height="10" rx="2" fill="#0F766E" />
          <text x="210" y="42.5" fontSize="10.2" fontWeight="600" fill="#334155">Passed all 3</text>
          <rect x="296" y="34" width="10" height="10" rx="2" fill="#D97706" />
          <text x="310" y="42.5" fontSize="10.2" fontWeight="600" fill="#334155">Mixed (1–2 of 3)</text>
          <rect x="422" y="34" width="10" height="10" rx="2" fill="#CBD5E1" />
          <text x="436" y="42.5" fontSize="10.2" fontWeight="600" fill="#334155">Failed all 3</text>

          {view === "both" ? (
            <>
              {renderPanel("A · ALL BENCHMARK TASKS (425 CASES)", 425, 196, 290, (m) => m.consistencyAll, true)}
              <line x1="564" y1="16" x2="564" y2="376" stroke="#E2E8F0" strokeWidth="1" />
              {renderPanel("B · STEP 3 NOVEL DECISIONS (65 CASES)", 65, 582, 260, (m) => m.consistencyStep3, false)}
            </>
          ) : view === "all" ? (
            renderPanel("ALL BENCHMARK TASKS · 3 INDEPENDENT ATTEMPTS PER CASE (425 CASES)", 425, 196, 520, (m) => m.consistencyAll, true)
          ) : (
            renderPanel("STEP 3 NOVEL CLINICAL DECISIONS · 3 INDEPENDENT ATTEMPTS PER CASE (65 CASES)", 65, 196, 520, (m) => m.consistencyStep3, true)
          )}
        </svg>
      )}
    </PaperFigureCard>
  );
}
