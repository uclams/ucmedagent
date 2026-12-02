"use client";

import { useState } from "react";
import Link from "next/link";
import PaperFigureCard, { PillGroup } from "./PaperFigureCard";
import {
  COMPLETE_MODELS,
  LLAMA_REPLAY,
  MEMORY_META,
  MEMORY_MODELS,
  NEON_EFFORT,
  STEP3_DATA,
  VISUALS2_FIGURES,
  fmtSignedPp,
  type MemoryStratum,
} from "@/lib/visuals2-data";

const FAMILY_COLOR: Record<string, string> = {
  gemini: "#1D5AC0",
  claude: "#0F766E",
  gpt: "#B45309",
  open: "#64748B",
};

/**
 * Figure 6 — Cost–Latency Pareto Frontier & Inverted-U Reasoning Effort Sweep
 */
export function Fig6EfficiencyEffort() {
  const meta = VISUALS2_FIGURES[5];
  const [hoveredModel, setHoveredModel] = useState<string | null>(null);

  const csv = {
    headers: [
      "panel",
      "configuration",
      "attempts",
      "accuracy_pct",
      "mean_or_median_loop_s",
      "cost_usd",
      "cost_basis_or_thinking_pct",
    ],
    rows: [
      ...COMPLETE_MODELS.map((m) => [
        "Full Benchmark (1,275 runs)",
        m.label,
        m.overallN,
        m.overallPct.toFixed(2),
        m.meanLoopS.toFixed(1),
        m.costUsd.toFixed(2),
        m.costBasisLabel,
      ]),
      ...NEON_EFFORT.map((e) => [
        "Matched Neon Effort (1,095 runs)",
        `Gemini 4 Neon (${e.label})`,
        e.allN,
        ((100 * e.allPassed) / e.allN).toFixed(2),
        e.medianLoopS.toFixed(1),
        e.costUsd.toFixed(2),
        `${e.thinkingPct.toFixed(1)}% thinking tokens`,
      ]),
    ],
  };

  // Log10 x-scale for Panel A: $0.60 to $450
  const minLog = Math.log10(0.6);
  const maxLog = Math.log10(450);
  const px0 = 64;
  const pw = 426;
  const sxCost = (usd: number) => px0 + ((Math.log10(Math.max(usd, 0.6)) - minLog) / (maxLog - minLog)) * pw;
  const py0 = 64;
  const ph = 290;
  const syAcc = (pct: number) => py0 + ((100 - pct) / 70) * ph; // 30%..100%

  // Carefully curated label offsets so ZERO model labels collide on the log scatter
  const labelOffset: Record<string, [number, number, "start" | "end" | "middle"]> = {
    "gemini-4-neon-medium-agy": [-8, -11, "end"],
    "fable-5.2-cc": [-10, 4, "end"],
    "opus-5.5-cc": [10, 14, "start"],
    "gemini-4-neon-low-agy": [-10, 13, "end"],
    "gpt-6.2-sol-medium-codex": [-8, -10, "end"],
    "gpt-6.2-astra-medium-codex": [10, 4, "start"],
    "haiku-5.5-cc": [-8, -10, "end"],
    "haiku-5.5-cc-medium": [10, 13, "start"],
    "llama-3.3-70b": [10, 4, "start"],
    "gemma-4-26b": [10, 4, "start"],
  };

  const frontier = COMPLETE_MODELS.filter(model => !COMPLETE_MODELS.some(other =>
    other.costUsd <= model.costUsd && other.overallPct >= model.overallPct &&
    (other.costUsd < model.costUsd || other.overallPct > model.overallPct)
  )).sort((a, b) => a.costUsd - b.costUsd);
  const paretoPoints = frontier
    .map((m) => `${sxCost(m.costUsd).toFixed(1)},${syAcc(m.overallPct).toFixed(1)}`)
    .join(" ");

  // Panel B coordinates (Neon Effort Inverted-U)
  const bx0 = 566;
  const bw = 326;
  const effortXs = [bx0 + 52, bx0 + 163, bx0 + 274];
  const syEffort = (pct: number) => 78 + ((100 - pct) / 14) * 140; // 86%..100%

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      footnote={
        <>
          Direct electricity and carbon emissions were not measured. Compute footprint is represented via API-equivalent token spend, thinking-token share, and agent-loop wall time.
        </>
      }
    >
      {(svgRef) => (
        <svg
          ref={svgRef}
          viewBox="0 0 920 426"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Accuracy versus cost Pareto frontier across 10 complete models and inverted-U reasoning effort curve on Gemini 4 Neon"
        >
          {/* PANEL A: Accuracy vs Cost (Log USD) */}
          <text x="16" y="22" fontSize="11.8" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            A · ACCURACY VS COST PER 1,275 RUNS (LOG USD)
          </text>
          <text x="16" y="38" fontSize="10" fill="#64748B">
            Circle = subscription API-equiv · Square = billed OpenRouter · Labels include mean loop time
          </text>

          {/* Horizontal gridlines (30..100%) */}
          {[30, 40, 50, 60, 70, 80, 90, 100].map((t) => {
            const y = syAcc(t);
            return (
              <g key={`ya-${t}`}>
                <line x1={px0} y1={y} x2={px0 + pw} y2={y} stroke="#E2E8F0" strokeWidth="1" strokeDasharray={t === 30 ? undefined : "3 3"} />
                <text x={px0 - 8} y={y + 3.5} fontSize="10" fill="#64748B" textAnchor="end">{t}%</text>
              </g>
            );
          })}

          {/* Log X-axis ticks */}
          {[1, 3, 10, 30, 100, 300].map((usd) => {
            const x = sxCost(usd);
            return (
              <g key={`xc-${usd}`}>
                <line x1={x} y1={py0} x2={x} y2={py0 + ph} stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />
                <text x={x} y={py0 + ph + 16} fontSize="10" fill="#64748B" textAnchor="middle">
                  ${usd}
                </text>
              </g>
            );
          })}

          {/* Pareto Frontier line */}
          <polyline
            points={paretoPoints}
            fill="none"
            stroke="#0F2133"
            strokeWidth="1.4"
            strokeDasharray="4 4"
            opacity="0.55"
          />
          <text x={sxCost(22)} y={syAcc(83)} fontSize="9.5" fontWeight="700" fill="#475569" transform={`rotate(-26 ${sxCost(22)} ${syAcc(83)})`}>
            Cost–accuracy Pareto frontier
          </text>

          {/* Points */}
          {COMPLETE_MODELS.map((m) => {
            const cx = sxCost(m.costUsd);
            const cy = syAcc(m.overallPct);
            const col = FAMILY_COLOR[m.family] ?? "#475569";
            const [dx, dy, anchor] = labelOffset[m.key] ?? [8, 0, "start"];
            const active = hoveredModel === m.key;
            return (
              <g
                key={m.key}
                onMouseEnter={() => setHoveredModel(m.key)}
                onMouseLeave={() => setHoveredModel(null)}
                style={{ cursor: "pointer" }}
              >
                {m.costBasis === "billed" ? (
                  <rect
                    x={cx - (active ? 6.5 : 5)}
                    y={cy - (active ? 6.5 : 5)}
                    width={active ? 13 : 10}
                    height={active ? 13 : 10}
                    rx="2"
                    fill={col}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                ) : (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={active ? 7 : 5.5}
                    fill={col}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                )}
                <text
                  x={cx + dx}
                  y={cy + dy}
                  fontSize="9.8"
                  fontWeight={m.overallPct >= 90 || active ? "700" : "500"}
                  fill="#0F2133"
                  textAnchor={anchor}
                >
                  {m.shortLabel.replace("Claude ", "").replace("Gemini 4 ", "")} ({m.meanLoopS.toFixed(1)}s)
                </text>
              </g>
            );
          })}

          <text x={px0 + pw / 2} y="394" fontSize="10.5" fontWeight="600" fill="#334155" textAnchor="middle">
            Total cost for 1,275 attempts (USD, log scale)
          </text>
          <text x="16" y={py0 + ph / 2} fontSize="10.5" fontWeight="600" fill="#334155" textAnchor="middle" transform={`rotate(-90 16 ${py0 + ph / 2})`}>
            Overall strict accuracy (%)
          </text>

          {/* Divider */}
          <line x1="528" y1="14" x2="528" y2="412" stroke="#E2E8F0" strokeWidth="1.2" />

          {/* PANEL B: Inverted-U Reasoning Effort Curve */}
          <text x="548" y="22" fontSize="11.8" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            B · INVERTED-U REASONING EFFORT (n = 1,095)
          </text>
          <text x="548" y="38" fontSize="10" fill="#64748B">
            Gemini 4 Neon matched 900 Stanford + 195 Step 3 attempts
          </text>

          {/* Accuracy Y-grid for Panel B (86..100%) */}
          {[88, 92, 96, 100].map((t) => {
            const y = syEffort(t);
            return (
              <g key={`yb-${t}`}>
                <line x1={bx0} y1={y} x2={bx0 + bw} y2={y} stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />
                <text x={bx0 - 8} y={y + 3.5} fontSize="9.8" fill="#64748B" textAnchor="end">{t}%</text>
              </g>
            );
          })}

          {/* Shaded peak highlight behind Medium */}
          <rect x={effortXs[1] - 42} y="66" width="84" height="162" rx="6" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="1" />
          <text x={effortXs[1]} y="80" fontSize="9" fontWeight="700" fill="#1D5AC0" textAnchor="middle">
            OPTIMAL PEAK
          </text>

          {/* Accuracy polyline */}
          <polyline
            points={NEON_EFFORT.map((e, i) => `${effortXs[i]},${syEffort((100 * e.allPassed) / e.allN).toFixed(1)}`).join(" ")}
            fill="none"
            stroke="#1D5AC0"
            strokeWidth="2.6"
          />

          {/* Step 3 secondary dashed line */}
          <polyline
            points={NEON_EFFORT.map((e, i) => `${effortXs[i]},${syEffort((100 * e.novelPassed) / e.novelN).toFixed(1)}`).join(" ")}
            fill="none"
            stroke="#0F766E"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />

          {NEON_EFFORT.map((e, i) => {
            const allPct = (100 * e.allPassed) / e.allN;
            const s3Pct = (100 * e.novelPassed) / e.novelN;
            const x = effortXs[i];
            const yAll = syEffort(allPct);
            const yS3 = syEffort(s3Pct);
            const isPeak = e.key === "medium";
            return (
              <g key={e.key}>
                <circle cx={x} cy={yS3} r="3.5" fill="#0F766E" />
                <circle cx={x} cy={yAll} r={isPeak ? 6.5 : 5} fill="#1D5AC0" stroke="#FFFFFF" strokeWidth="1.6" />
                <text x={x} y={yAll - 11} fontSize="11.5" fontWeight="700" fill="#0F2133" textAnchor="middle">
                  {allPct.toFixed(1)}%
                </text>
                <text x={x} y={yAll + 17} fontSize="9.2" fill="#64748B" textAnchor="middle">
                  {e.allPassed}/{e.allN}
                </text>
              </g>
            );
          })}

          {/* Mini legend for Panel B */}
          <line x1="566" y1="54" x2="584" y2="54" stroke="#1D5AC0" strokeWidth="2.5" />
          <text x="589" y="57.5" fontSize="9.8" fontWeight="600" fill="#0F2133">Matched overall (1,095)</text>
          <line x1="726" y1="54" x2="744" y2="54" stroke="#0F766E" strokeWidth="1.6" strokeDasharray="4 3" />
          <text x="749" y="57.5" fontSize="9.8" fontWeight="600" fill="#0F766E">Step 3 (195)</text>

          {/* Lower sub-chart in Panel B: Resource cost, latency & thinking share cards */}
          <text x="548" y="250" fontSize="10.2" fontWeight="700" fill="#475569" letterSpacing="0.02em">
            COMPUTE FOOTPRINT BY EFFORT LEVEL
          </text>

          {NEON_EFFORT.map((e, i) => {
            const cardW = 108;
            const gap = 8;
            const cx = 548 + i * (cardW + gap);
            const isXHigh = e.key === "xhigh";
            const isMed = e.key === "medium";
            const barH = (e.medianLoopS / 100) * 44;
            return (
              <g key={`foot-${e.key}`}>
                <rect
                  x={cx}
                  y="260"
                  width={cardW}
                  height="150"
                  rx="6"
                  fill={isXHigh ? "#FEF2F2" : isMed ? "#F8FAFC" : "#FFFFFF"}
                  stroke={isXHigh ? "#FCA5A5" : isMed ? "#1D5AC0" : "#CBD5E1"}
                  strokeWidth={isMed ? 1.5 : 1}
                />
                <text x={cx + cardW / 2} y="278" fontSize="11" fontWeight="700" fill="#0F2133" textAnchor="middle">
                  {e.short}
                </text>
                {/* Latency bar */}
                <rect x={cx + 34} y={332 - barH} width="40" height={barH} rx="3" fill={isXHigh ? "#B42318" : isMed ? "#1D5AC0" : "#64748B"} />
                <text x={cx + cardW / 2} y={326 - barH} fontSize="10.5" fontWeight="700" fill={isXHigh ? "#B42318" : "#0F2133"} textAnchor="middle">
                  {e.medianLoopS.toFixed(1)} s
                </text>
                <line x1={cx + 10} y1="333" x2={cx + cardW - 10} y2="333" stroke="#CBD5E1" strokeWidth="1" />
                <text x={cx + cardW / 2} y="348" fontSize="9.2" fill="#64748B" textAnchor="middle">
                  median loop
                </text>
                <text x={cx + cardW / 2} y="368" fontSize="11.5" fontWeight="700" fill={isXHigh ? "#B42318" : "#0F2133"} textAnchor="middle">
                  ${e.costUsd.toFixed(2)}
                </text>
                <text x={cx + cardW / 2} y="382" fontSize="9" fill="#64748B" textAnchor="middle">
                  API-equiv (1,095)
                </text>
                <text x={cx + cardW / 2} y="400" fontSize="9.5" fontWeight="700" fill={isXHigh ? "#991B1B" : "#334155"} textAnchor="middle">
                  {e.thinkingPct.toFixed(1)}% thinking
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </PaperFigureCard>
  );
}

/**
 * Figure 8 — Cross-Task Self-Reflected Memory Forest Plot (ucla-memory-v1, 7 Models, 3,486 Runs)
 */
export function Fig8MemoryExtension() {
  const meta = VISUALS2_FIGURES[7];
  const [stratum, setStratum] = useState<MemoryStratum>("all");
  const [llamaReplay, setLlamaReplay] = useState(false);

  const rows = MEMORY_MODELS.map((m) => {
    const useReplay = llamaReplay && stratum === "all" && m.key === "llama-3.3-70b";
    if (useReplay) {
      return {
        key: m.key,
        shortLabel: `${m.shortLabel} (paren replay)`,
        lessons: m.lessons,
        n: LLAMA_REPLAY.replay.n,
        baseline: LLAMA_REPLAY.replay.baseline,
        memory: LLAMA_REPLAY.replay.memory,
        improved: LLAMA_REPLAY.replay.improved,
        worsened: LLAMA_REPLAY.replay.worsened,
        deltaPp: LLAMA_REPLAY.replay.delta_pp,
        ciLow: LLAMA_REPLAY.replay.ci_pp[0],
        ciHigh: LLAMA_REPLAY.replay.ci_pp[1],
        isReplay: true,
      };
    }
    const s = m.strata[stratum];
    return {
      key: m.key,
      shortLabel: m.shortLabel,
      lessons: m.lessons,
      ...s,
      isReplay: false,
    };
  });

  const csv = {
    headers: ["model", "stratum", "lessons", "pairs_n", "baseline_passed", "memory_passed", "improved", "worsened", "delta_pp", "ci95_low_pp", "ci95_high_pp"],
    rows: rows.map((r) => [
      r.shortLabel,
      stratum,
      r.lessons,
      r.n,
      r.baseline,
      r.memory,
      r.improved,
      r.worsened,
      r.deltaPp.toFixed(2),
      r.ciLow.toFixed(2),
      r.ciHigh.toFixed(2),
    ]),
  };

  const domainMin = stratum === "all" ? -26 : -38;
  const domainMax = stratum === "all" ? 24 : 46;
  const plotX = 212;
  const plotW = 418;
  const sx = (v: number) => plotX + ((v - domainMin) / (domainMax - domainMin)) * plotW;
  const zeroX = sx(0);
  const ticks = stratum === "all" ? [-20, -10, 0, 10, 20] : [-30, -20, -10, 0, 10, 20, 30, 40];

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      controls={
        <>
          <PillGroup
            label="Memory cohort stratum"
            value={stratum}
            onChange={(next) => {
              setStratum(next);
              if (next !== "all") setLlamaReplay(false);
            }}
            options={[
              { value: "all", label: `All Held-Out (${MEMORY_META.heldOutTasks} tasks)` },
              { value: "new_patient", label: "Step 1 (20)" },
              { value: "reworded", label: "Step 2 (20)" },
              { value: "novel", label: "Step 3 (43)" },
            ]}
          />
          <button
            type="button"
            disabled={stratum !== "all"}
            aria-pressed={llamaReplay}
            onClick={() => setLlamaReplay((v) => !v)}
            className={`h-7 rounded-md border px-2.5 text-[11.5px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              llamaReplay
                ? "border-[#0f2133] bg-[#0f2133] text-white dark:border-[#f1f5f9] dark:bg-[#f1f5f9] dark:text-[#0f172a]"
                : "border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg"
            }`}
            title="Exploratory replay restoring missing parentheses in Llama FINISH([...]) calls"
          >
            {llamaReplay ? "Showing Llama Paren Replay (+1.6 pp)" : "Apply Llama Paren Replay"}
          </button>
        </>
      }
    >
      {(svgRef) => (
        <svg
          ref={svgRef}
          viewBox="0 0 920 338"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Paired cross-task memory forest plot showing percentage-point accuracy deltas and 95% patient-clustered bootstrap confidence intervals across 7 models"
        >
          <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            PAIRED MEMORY EFFECT (MEMORY − BASELINE, 95% PATIENT-CLUSTERED BOOTSTRAP CI)
          </text>
          <text x="904" y="22" fontSize="10.2" fill="#64748B" textAnchor="end">
            {MEMORY_META.verified.toLocaleString()} verified runs · {MEMORY_META.heldOutPatients} held-out patients · 10,000 bootstrap draws
          </text>

          {/* Subtle directional background shading */}
          <rect x={plotX} y="48" width={zeroX - plotX} height="236" fill="#FEF2F2" opacity="0.45" />
          <rect x={zeroX} y="48" width={plotX + plotW - zeroX} height="236" fill="#F0FDF9" opacity="0.55" />

          {/* Column labels */}
          <text x={plotX - 12} y="42" fontSize="10" fontWeight="700" fill="#64748B" textAnchor="end">
            MODEL (LESSONS)
          </text>
          <text x={zeroX - 10} y="42" fontSize="9.8" fontWeight="700" fill="#991B1B" textAnchor="end">
            ← Worsened
          </text>
          <text x={zeroX + 10} y="42" fontSize="9.8" fontWeight="700" fill="#0F766E" textAnchor="start">
            Improved →
          </text>
          <text x="720" y="42" fontSize="10" fontWeight="700" fill="#64748B" textAnchor="end">
            BASE → MEM
          </text>
          <text x="790" y="42" fontSize="10" fontWeight="700" fill="#64748B" textAnchor="end">
            Δ (pp)
          </text>
          <text x="904" y="42" fontSize="10" fontWeight="700" fill="#64748B" textAnchor="end">
            95% CI
          </text>

          {/* Gridlines & Zero line */}
          {ticks.map((t) => {
            const x = sx(t);
            const isZero = t === 0;
            return (
              <g key={t}>
                <line
                  x1={x}
                  y1="48"
                  x2={x}
                  y2="284"
                  stroke={isZero ? "#0F2133" : "#CBD5E1"}
                  strokeWidth={isZero ? 1.4 : 1}
                  strokeDasharray={isZero ? "4 3" : "2 3"}
                />
                <text x={x} y="300" fontSize="10" fontWeight={isZero ? "700" : "400"} fill={isZero ? "#0F2133" : "#64748B"} textAnchor="middle">
                  {t > 0 ? `+${t}` : t}
                </text>
              </g>
            );
          })}
          <text x={plotX + plotW / 2} y="320" fontSize="10.2" fontWeight="600" fill="#475569" textAnchor="middle">
            Paired accuracy change (percentage points)
          </text>

          {rows.map((r, idx) => {
            const y = 66 + idx * 32;
            const sigPos = r.ciLow > 0;
            const sigNeg = r.ciHigh < 0;
            const color = r.isReplay ? "#5B3CC4" : sigPos ? "#0F766E" : sigNeg ? "#B42318" : "#334155";
            const xLo = sx(Math.max(domainMin, r.ciLow));
            const xHi = sx(Math.min(domainMax, r.ciHigh));
            const xPt = sx(r.deltaPp);
            return (
              <g key={r.key}>
                {idx % 2 === 1 && <rect x="8" y={y - 14} width="904" height="28" rx="3" fill="#F8FAFC" opacity="0.6" />}
                <text x={plotX - 12} y={y + 4} fontSize="11" fontWeight={sigPos || sigNeg || r.isReplay ? "700" : "500"} fill="#0F2133" textAnchor="end">
                  {r.shortLabel}
                  <tspan fontSize="9.8" fontWeight="500" fill="#64748B"> ({r.lessons})</tspan>
                </text>

                {/* CI whisker */}
                <line x1={xLo} y1={y} x2={xHi} y2={y} stroke={color} strokeWidth="2.2" />
                <line x1={xLo} y1={y - 5} x2={xLo} y2={y + 5} stroke={color} strokeWidth="1.6" />
                <line x1={xHi} y1={y - 5} x2={xHi} y2={y + 5} stroke={color} strokeWidth="1.6" />

                {/* Diamond estimate */}
                <rect
                  x={xPt - 5}
                  y={y - 5}
                  width="10"
                  height="10"
                  rx="1"
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                  transform={`rotate(45 ${xPt} ${y})`}
                />

                {/* Right numeric summary columns */}
                <text x="720" y={y + 4} fontSize="10.5" fill="#475569" textAnchor="end">
                  {r.baseline}→{r.memory}/{r.n}
                </text>
                <text x="790" y={y + 4} fontSize="11" fontWeight="700" fill={color} textAnchor="end">
                  {fmtSignedPp(r.deltaPp)} pp
                </text>
                <text x="904" y={y + 4} fontSize="10.2" fill="#475569" textAnchor="end">
                  [{fmtSignedPp(r.ciLow)}, {fmtSignedPp(r.ciHigh)}]
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </PaperFigureCard>
  );
}

/**
 * Figure 9 — Full 13-Question × 13-Model Step 3 Publication Matrix
 */
type Step3Sort = "difficulty" | "id";

const SHORT_STEP3_MODELS = [
  "Neon Med",
  "Fable",
  "Opus",
  "Neon Low",
  "Sol",
  "Astra",
  "Haiku Hi",
  "Haiku Med",
  "Llama 70B",
  "Gemma 26B",
  "Haiku*",
  "Neon XHi*",
  "Nemotron*",
];

function step3CellFill(passed: number, n: number): { bg: string; fg: string } {
  const pct = n ? (100 * passed) / n : 0;
  if (pct >= 95) return { bg: "#0F766E", fg: "#FFFFFF" };
  if (pct >= 80) return { bg: "#CCFBF1", fg: "#115E59" };
  if (pct >= 60) return { bg: "#E0F2FE", fg: "#075985" };
  if (pct >= 35) return { bg: "#FEF3C7", fg: "#92400E" };
  if (pct > 0) return { bg: "#FFEDD5", fg: "#9A3412" };
  return { bg: "#FEE2E2", fg: "#991B1B" };
}

export function Fig9Step3Matrix() {
  const meta = VISUALS2_FIGURES[8];
  const [sortBy, setSortBy] = useState<Step3Sort>("difficulty");
  const [focusCell, setFocusCell] = useState<{
    qKey: string;
    qLabel: string;
    model: string;
    passed: number;
    n: number;
  } | null>(null);

  const questions = [...STEP3_DATA.questions].sort((a, b) => {
    if (sortBy === "id") return a.key.localeCompare(b.key);
    return a.total.passed / a.total.n - b.total.passed / b.total.n;
  });

  const csv = {
    headers: ["question_id", "question", "cases", "pooled_passed", "pooled_n", ...STEP3_DATA.models.map((m) => m.label)],
    rows: [
      ...questions.map((q) => [
        q.key,
        q.label,
        q.cases,
        q.total.passed,
        q.total.n,
        ...q.cells.map((c) => `${c.passed}/${c.n}`),
      ]),
      [
        "all",
        STEP3_DATA.total.label,
        STEP3_DATA.total.cases,
        STEP3_DATA.total.total.passed,
        STEP3_DATA.total.total.n,
        ...STEP3_DATA.total.cells.map((c) => `${c.passed}/${c.n}`),
      ],
    ],
  };

  const labelColW = 236;
  const pooledW = 46;
  const cellW = 41;
  const gap = 3;
  const rowH = 27;

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      controls={
        <>
          <PillGroup
            label="Sort Step 3 questions"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: "difficulty", label: "Sort: Hardest → Easiest" },
              { value: "id", label: "Sort: Task ID" },
            ]}
          />
          <div className="text-[11.5px] text-muted">
            {focusCell ? (
              <span className="inline-flex items-center gap-2 text-fg">
                <strong>{focusCell.model}</strong> on <span className="font-medium">{focusCell.qLabel}</span>:{" "}
                <strong className="tnum">{focusCell.passed}/{focusCell.n} ({((100 * focusCell.passed) / focusCell.n).toFixed(1)}%)</strong>{" "}
                <Link className="link" href={`/tasks?step=step3&type=${focusCell.qKey}`}>Open cases →</Link>
              </span>
            ) : (
              <span>Hover any cell to inspect exact counts · *Partial coverage configurations</span>
            )}
          </div>
        </>
      }
    >
      {(svgRef) => (
        <svg
          ref={svgRef}
          viewBox="0 0 920 492"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Complete Step 3 heatmap across 13 clinical questions and 13 model configurations"
        >
          <text x="16" y="20" fontSize="11.5" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            ALL 13 STEP 3 CLINICAL QUESTIONS (65 SYNTHETIC CASES · 2,275 SCORED ATTEMPTS)
          </text>
          <text x="904" y="20" fontSize="9.8" fill="#64748B" textAnchor="end">
            *Partial coverage (1× rep or Stanford+Step 3 only)
          </text>

          {/* Column group labels */}
          <text x={labelColW + pooledW / 2} y="46" fontSize="9.5" fontWeight="700" fill="#0F2133" textAnchor="middle">
            POOLED
          </text>
          <text x={labelColW + pooledW + 10 + (10 * (cellW + gap)) / 2} y="38" fontSize="9" fontWeight="700" fill="#475569" textAnchor="middle" letterSpacing="0.04em">
            10 COMPLETE CONFIGURATIONS (3× REPS)
          </text>
          <text x={labelColW + pooledW + 16 + 10 * (cellW + gap) + (3 * (cellW + gap)) / 2} y="38" fontSize="9" fontWeight="700" fill="#64748B" textAnchor="middle" letterSpacing="0.04em">
            PARTIAL*
          </text>

          {/* Angled / crisp short model headers */}
          {SHORT_STEP3_MODELS.map((lbl, mi) => {
            const extraGap = mi >= 10 ? 6 : 0;
            const cx = labelColW + pooledW + 10 + mi * (cellW + gap) + extraGap + cellW / 2;
            return (
              <text
                key={lbl}
                x={cx}
                y="74"
                fontSize="9.2"
                fontWeight={mi < 4 ? "700" : "500"}
                fill="#0F2133"
                textAnchor="start"
                transform={`rotate(-36 ${cx} 74)`}
              >
                {lbl}
              </text>
            );
          })}

          {/* Separator between complete & partial */}
          <line
            x1={labelColW + pooledW + 10 + 10 * (cellW + gap) + 1.5}
            y1="44"
            x2={labelColW + pooledW + 10 + 10 * (cellW + gap) + 1.5}
            y2="466"
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Rows */}
          {questions.map((q, ri) => {
            const y = 84 + ri * rowH;
            const pStyle = step3CellFill(q.total.passed, q.total.n);
            const pPct = Math.round((100 * q.total.passed) / q.total.n);
            return (
              <g key={q.key}>
                <text x={labelColW - 10} y={y + 16} fontSize="10.2" fontWeight="500" fill="#0F2133" textAnchor="end">
                  {q.label.length > 40 ? `${q.label.slice(0, 39)}…` : q.label}
                  <tspan fontSize="9" fill="#64748B"> ({q.cases})</tspan>
                </text>

                {/* Pooled cell */}
                <rect x={labelColW} y={y + 2} width={pooledW} height="22" rx="3" fill={pStyle.bg} stroke="#0F2133" strokeOpacity="0.18" />
                <text x={labelColW + pooledW / 2} y={y + 16.5} fontSize="9.8" fontWeight="700" fill={pStyle.fg} textAnchor="middle">
                  {pPct}%
                </text>

                {/* 13 model cells */}
                {q.cells.map((cell, mi) => {
                  const extraGap = mi >= 10 ? 6 : 0;
                  const x = labelColW + pooledW + 10 + mi * (cellW + gap) + extraGap;
                  const st = step3CellFill(cell.passed, cell.n);
                  const pct = Math.round((100 * cell.passed) / cell.n);
                  return (
                    <g
                      key={`${q.key}-${mi}`}
                      onMouseEnter={() =>
                        setFocusCell({
                          qKey: q.key,
                          qLabel: q.label,
                          model: STEP3_DATA.models[mi].label,
                          passed: cell.passed,
                          n: cell.n,
                        })
                      }
                      onMouseLeave={() => setFocusCell(null)}
                      style={{ cursor: "pointer" }}
                    >
                      <rect x={x} y={y + 2} width={cellW} height="22" rx="3" fill={st.bg} />
                      <text x={x + cellW / 2} y={y + 16.2} fontSize="9.5" fontWeight="700" fill={st.fg} textAnchor="middle">
                        {pct}%
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Total summary row */}
          {(() => {
            const y = 84 + questions.length * rowH + 6;
            const tot = STEP3_DATA.total;
            const totPct = ((100 * tot.total.passed) / tot.total.n).toFixed(1);
            return (
              <g>
                <line x1="16" y1={y - 4} x2="904" y2={y - 4} stroke="#0F2133" strokeWidth="1.2" />
                <text x={labelColW - 10} y={y + 16} fontSize="10.8" fontWeight="700" fill="#0F2133" textAnchor="end">
                  All Step 3 questions (65)
                </text>
                <rect x={labelColW} y={y + 2} width={pooledW} height="23" rx="3" fill="#0F2133" />
                <text x={labelColW + pooledW / 2} y={y + 17} fontSize="9.8" fontWeight="700" fill="#FFFFFF" textAnchor="middle">
                  {totPct}%
                </text>
                {tot.cells.map((cell, mi) => {
                  const extraGap = mi >= 10 ? 6 : 0;
                  const x = labelColW + pooledW + 10 + mi * (cellW + gap) + extraGap;
                  const pct = ((100 * cell.passed) / cell.n).toFixed(0);
                  const st = step3CellFill(cell.passed, cell.n);
                  return (
                    <g key={`tot-${mi}`}>
                      <rect x={x} y={y + 2} width={cellW} height="23" rx="3" fill={st.bg} stroke="#0F2133" strokeOpacity="0.22" />
                      <text x={x + cellW / 2} y={y + 17} fontSize="9.5" fontWeight="700" fill={st.fg} textAnchor="middle">
                        {pct}%
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })()}

          {/* Compact color legend footer */}
          <text x="16" y="484" fontSize="9.5" fill="#64748B">
            Legend:
          </text>
          {[
            { bg: "#0F766E", label: "95–100%" },
            { bg: "#CCFBF1", label: "80–94%" },
            { bg: "#E0F2FE", label: "60–79%" },
            { bg: "#FEF3C7", label: "35–59%" },
            { bg: "#FFEDD5", label: "1–34%" },
            { bg: "#FEE2E2", label: "0%" },
          ].map((item, i) => (
            <g key={item.label}>
              <rect x={64 + i * 78} y="475" width="11" height="10" rx="2" fill={item.bg} stroke="#CBD5E1" strokeWidth="0.6" />
              <text x={79 + i * 78} y="483.5" fontSize="9.5" fill="#475569">{item.label}</text>
            </g>
          ))}
        </svg>
      )}
    </PaperFigureCard>
  );
}
