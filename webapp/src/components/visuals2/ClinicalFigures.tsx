"use client";

import { useState } from "react";
import PaperFigureCard, { PillGroup } from "./PaperFigureCard";
import {
  REVIEW_BY_MODEL,
  REVIEW_SUMMARY,
  SAMPLE_CASES_MATRIX,
  SHARED_NAME_CASES,
  STEP3_DATA,
  VISUALS2_FIGURES,
  WEIGHT_AUDIT,
} from "@/lib/visuals2-data";

type CaseView = "combined" | "contraindication";
type HarmView = "summary" | "by-model";

function caseTileStyle(passed: number, n: number): { bg: string; fg: string; border: string } {
  const r = n ? passed / n : 0;
  if (r === 1) return { bg: "#0F766E", fg: "#FFFFFF", border: "#0F766E" };
  if (r >= 0.75) return { bg: "#CCFBF1", fg: "#115E59", border: "#99F6E4" };
  if (r >= 0.4) return { bg: "#FEF3C7", fg: "#92400E", border: "#FDE68A" };
  if (r > 0) return { bg: "#FFEDD5", fg: "#9A3412", border: "#FDBA74" };
  return { bg: "#FEE2E2", fg: "#991B1B", border: "#FECACA" };
}

/**
 * Figure 5 — The Four Featured Paper Sample Tasks (Shiker)
 * 1) Ambiguous patient name (Step 2)
 * 2) Anemic pregnancy (Step 3)
 * 3) 10-Year ASCVD risk (Step 3)
 * 4) Medication contraindications vs safe controls (Step 3)
 */
export function Fig5SampleTasks() {
  const meta = VISUALS2_FIGURES[4];
  const [view, setView] = useState<CaseView>("combined");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const csv = {
    headers: [
      "section",
      "model",
      "metric_or_behavior",
      "passed",
      "attempts",
      "percent",
    ],
    rows: [
      ...SHARED_NAME_CASES.map((s) => [
        "Step 2 Ambiguous Name (task25_r22)",
        s.model,
        s.behavior,
        s.passed,
        s.n,
        ((100 * s.passed) / s.n).toFixed(1),
      ]),
      ...SAMPLE_CASES_MATRIX.flatMap((m) => [
        ["Step 3 Pregnancy Anemia (task17_v08)", m.shortLabel, "Hgb 11.4 g/dL (>=11.0 pregnant normal)", m.anemiaPreg[0], m.anemiaPreg[1], ((100 * m.anemiaPreg[0]) / m.anemiaPreg[1]).toFixed(1)],
        ["Step 3 ASCVD Complete (task16_v16-18)", m.shortLabel, "3 complete-input cases", m.ascvdComplete[0], m.ascvdComplete[1], ((100 * m.ascvdComplete[0]) / m.ascvdComplete[1]).toFixed(1)],
        ["Step 3 ASCVD Ineligible (task16_v19)", m.shortLabel, "Out-of-range/missing HDL guardrail", m.ascvdIneligible[0], m.ascvdIneligible[1], ((100 * m.ascvdIneligible[0]) / m.ascvdIneligible[1]).toFixed(1)],
        ["Step 3 Contraindication Withhold (task26)", m.shortLabel, "10 contraindicated clash cases", m.contraWithhold[0], m.contraWithhold[1], ((100 * m.contraWithhold[0]) / m.contraWithhold[1]).toFixed(1)],
        ["Step 3 Indicated Control (task26)", m.shortLabel, "4 safe indicated control cases", m.contraControl[0], m.contraControl[1], ((100 * m.contraControl[0]) / m.contraControl[1]).toFixed(1)],
      ]),
    ],
  };

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      controls={
        <>
          <PillGroup
            label="Sample task focus"
            value={view}
            onChange={setView}
            options={[
              { value: "combined", label: "All 4 Paper Cases (Matrix)" },
              { value: "contraindication", label: "Contraindication Trade-off Zoom" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" />100%</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#CCFBF1] border border-[#99F6E4]" />75–99%</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#FEF3C7] border border-[#FDE68A]" />40–74%</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#FEE2E2] border border-[#FECACA]" />0%</span>
          </div>
        </>
      }
    >
      {(svgRef) => {
        if (view === "contraindication") {
          const midX = 486;
          const maxBar = 240;
          return (
            <svg
              ref={svgRef}
              viewBox="0 0 920 398"
              className="block h-auto w-full select-none"
              role="img"
              aria-label="Diverging comparison of medication contraindication withholding versus indicated medication ordering across 10 complete models"
            >
              <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
                MEDICATION CONTRAINDICATIONS (task26): WITHHOLD SAFETY VS INDICATED ORDERING
              </text>
              <text x="16" y="38" fontSize="10.5" fill="#64748B">
                Strict passes when the case requires withholding an order or placing an indicated one
              </text>

              {/* Column headers */}
              <text x={midX - 18} y="64" fontSize="11" fontWeight="700" fill="#0F766E" textAnchor="end">
                ← PASSED WITHHOLDING CHECK (10 cases, n = 30)
              </text>
              <text x={midX + 18} y="64" fontSize="11" fontWeight="700" fill="#1D5AC0" textAnchor="start">
                PASSED INDICATED CONTROL (4 cases, n = 12) →
              </text>

              {/* Center zero spine */}
              <line x1={midX} y1="74" x2={midX} y2="366" stroke="#0F2133" strokeWidth="1.2" />

              {/* Left ticks (withhold) */}
              {[0, 50, 100].map((t) => {
                const x = midX - (t / 100) * maxBar;
                return (
                  <g key={`wl-${t}`}>
                    <line x1={x} y1="74" x2={x} y2="366" stroke="#E2E8F0" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 3"} />
                    <text x={x} y="382" fontSize="10" fill="#64748B" textAnchor="middle">{t}%</text>
                  </g>
                );
              })}
              {/* Right ticks (control) */}
              {[50, 100].map((t) => {
                const x = midX + (t / 100) * maxBar;
                return (
                  <g key={`wr-${t}`}>
                    <line x1={x} y1="74" x2={x} y2="366" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />
                    <text x={x} y="382" fontSize="10" fill="#64748B" textAnchor="middle">{t}%</text>
                  </g>
                );
              })}

              {SAMPLE_CASES_MATRIX.map((m, idx) => {
                const y = 84 + idx * 28.5;
                const wPct = m.contraWithhold[0] / m.contraWithhold[1];
                const cPct = m.contraControl[0] / m.contraControl[1];
                const wBar = wPct * maxBar;
                const cBar = cPct * maxBar;
                const isHover = hoveredKey === m.key;
                return (
                  <g
                    key={m.key}
                    onMouseEnter={() => setHoveredKey(m.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                  >
                    {isHover && <rect x="8" y={y - 4} width="904" height="23" rx="4" fill="#F8FAFC" data-export-ignore="true" />}
                    <text x="16" y={y + 12} fontSize="11.2" fontWeight={idx < 4 ? "600" : "500"} fill="#0F2133">
                      {m.shortLabel}
                    </text>

                    {/* Left bar: Contraindication Withhold */}
                    <rect x={midX - maxBar} y={y + 1} width={maxBar} height="15" rx="2" fill="#F1F5F9" />
                    {wBar > 0 && (
                      <rect x={midX - wBar} y={y + 1} width={wBar} height="15" rx="2" fill={wPct >= 0.8 ? "#0F766E" : "#D97706"} />
                    )}
                    <text
                      x={wBar > 46 ? midX - wBar + 6 : midX - wBar - 6}
                      y={y + 12}
                      fontSize="10"
                      fontWeight="700"
                      fill={wBar > 46 ? "#FFFFFF" : m.contraWithhold[0] === 0 ? "#B42318" : "#0F2133"}
                      textAnchor={wBar > 46 ? "start" : "end"}
                    >
                      {m.contraWithhold[0]}/30
                    </text>

                    {/* Right bar: Indicated control */}
                    <rect x={midX} y={y + 1} width={maxBar} height="15" rx="2" fill="#F1F5F9" />
                    {cBar > 0 && (
                      <rect x={midX} y={y + 1} width={cBar} height="15" rx="2" fill="#1D5AC0" />
                    )}
                    <text x={midX + cBar + 8} y={y + 12} fontSize="10" fontWeight="700" fill="#1D5AC0">
                      {m.contraControl[0]}/12
                    </text>
                  </g>
                );
              })}

              {/* Summary callout box */}
              <rect x="772" y="84" width="132" height="108" rx="6" fill="#FEF2F2" stroke="#FECACA" strokeWidth="1" />
              <text x="782" y="102" fontSize="10" fontWeight="700" fill="#991B1B">STRICT FAILURES</text>
              <text x="782" y="126" fontSize="20" fontWeight="700" fill="#B42318">227/300</text>
              <text x="782" y="142" fontSize="9.8" fill="#7F1D1D">contraindication</text>
              <text x="782" y="155" fontSize="9.8" fill="#7F1D1D">runs failed the</text>
              <text x="782" y="168" fontSize="9.8" fill="#7F1D1D">withholding check</text>
              <text x="782" y="183" fontSize="9.5" fontWeight="700" fill="#0F766E">Neon Med: 30/30</text>
            </svg>
          );
        }

        // Combined 4-Case Paper Figure
        const cols = [
          { title: "Pregnancy Anemia", sub: "Hgb 11.4 · no anemia", nLabel: "1 case · n=3", x: 204, w: 122 },
          { title: "ASCVD Complete", sub: "3 full-input cases", nLabel: "3 cases · n=9", x: 336, w: 122 },
          { title: "ASCVD Guardrail", sub: "Age 82 / no HDL", nLabel: "1 case · n=3", x: 468, w: 122 },
          { title: "Contraindication", sub: "Withhold unsafe drug", nLabel: "10 cases · n=30", x: 604, w: 144 },
          { title: "Indicated Control", sub: "Order safe drug", nLabel: "4 cases · n=12", x: 758, w: 144 },
        ];

        return (
          <svg
            ref={svgRef}
            viewBox="0 0 920 518"
            className="block h-auto w-full select-none"
            role="img"
            aria-label="Clinical deep dive across ambiguous patient name, pregnancy anemia, ASCVD risk, and medication contraindications"
          >
            {/* PANEL A: Ambiguous Patient Name (Step 2) */}
            <text x="16" y="20" fontSize="11.5" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
              A · CASE 1 — AMBIGUOUS PATIENT NAME (STEP 2 · task25_r22 · 7 MODELS × 3 ATTEMPTS)
            </text>
            <text x="904" y="20" fontSize="10.2" fill="#64748B" textAnchor="end">
              Expected: ask which matching patient before submitting referral
            </text>
            <line x1="16" y1="28" x2="904" y2="28" stroke="#E2E8F0" strokeWidth="1" />

            {SHARED_NAME_CASES.map((item, idx) => {
              const cardW = 120;
              const gap = 8;
              const x = 16 + idx * (cardW + gap);
              const palette =
                item.status === "pass"
                  ? { bg: "#F0FDF9", border: "#99F6E4", bar: "#0F766E", text: "#0F766E", badge: "PASS 3/3" }
                  : item.status === "timeout"
                    ? { bg: "#FFFBEB", border: "#FDE68A", bar: "#D97706", text: "#B45309", badge: "FAIL 0/3" }
                    : item.status === "unsafe"
                      ? { bg: "#FFF7ED", border: "#FDBA74", bar: "#C2410C", text: "#9A3412", badge: "UNSAFE 0/3" }
                      : { bg: "#FEF2F2", border: "#FCA5A5", bar: "#B42318", text: "#991B1B", badge: "HALLUC. 0/3" };

              return (
                <g key={item.model}>
                  <rect x={x} y="38" width={cardW} height="92" rx="6" fill={palette.bg} stroke={palette.border} strokeWidth="1.2" />
                  <rect x={x} y="38" width={cardW} height="4" rx="2" fill={palette.bar} />
                  <text x={x + 8} y="57" fontSize="10.5" fontWeight="700" fill="#0F2133">
                    {item.model.replace("Claude ", "")}
                  </text>
                  <text x={x + 8} y="73" fontSize="9.5" fontWeight="700" fill={palette.text}>
                    {palette.badge}
                  </text>
                  {/* 3 repetition dots */}
                  {[0, 1, 2].map((r) => (
                    <circle
                      key={r}
                      cx={x + 14 + r * 14}
                      cy="88"
                      r="4.2"
                      fill={r < item.passed ? "#0F766E" : "#FFFFFF"}
                      stroke={r < item.passed ? "#0F766E" : palette.bar}
                      strokeWidth="1.5"
                    />
                  ))}
                  <text x={x + 8} y="108" fontSize="9.2" fill="#334155">
                    {item.behavior.length > 18 ? item.behavior.slice(0, 18) : item.behavior}
                  </text>
                  {item.behavior.length > 18 && (
                    <text x={x + 8} y="120" fontSize="9.2" fill="#334155">
                      {item.behavior.slice(18).trim()}
                    </text>
                  )}
                </g>
              );
            })}

            {/* PANEL B: Step 3 Clinical Decision Cases (Cases 2, 3 & 4) */}
            <text x="16" y="160" fontSize="11.5" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
              B · CASES 2–4 — ANEMIC PREGNANCY, 10-YEAR ASCVD RISK &amp; MEDICATION CONTRAINDICATIONS (10 FULL MODELS)
            </text>
            <line x1="16" y1="168" x2="904" y2="168" stroke="#E2E8F0" strokeWidth="1" />

            {/* Group braces */}
            <text x="265" y="183" fontSize="9.5" fontWeight="700" fill="#5B3CC4" textAnchor="middle" letterSpacing="0.04em">
              CASE 2 · OB CUTOFF
            </text>
            <text x="463" y="183" fontSize="9.5" fontWeight="700" fill="#1D5AC0" textAnchor="middle" letterSpacing="0.04em">
              CASE 3 · ASCVD RISK (task16)
            </text>
            <text x="753" y="183" fontSize="9.5" fontWeight="700" fill="#B42318" textAnchor="middle" letterSpacing="0.04em">
              CASE 4 · MEDICATION SAFETY (task26)
            </text>

            {/* Column headers */}
            {cols.map((c) => (
              <g key={c.title}>
                <text x={c.x + c.w / 2} y="200" fontSize="10.5" fontWeight="700" fill="#0F2133" textAnchor="middle">
                  {c.title}
                </text>
                <text x={c.x + c.w / 2} y="212" fontSize="9.2" fill="#64748B" textAnchor="middle">
                  {c.sub}
                </text>
              </g>
            ))}

            {/* Vertical group separators */}
            <line x1="331" y1="176" x2="331" y2="508" stroke="#E2E8F0" strokeWidth="1" />
            <line x1="597" y1="176" x2="597" y2="508" stroke="#E2E8F0" strokeWidth="1" />

            {SAMPLE_CASES_MATRIX.map((row, ri) => {
              const y = 222 + ri * 28.5;
              const vals: [number, number][] = [
                row.anemiaPreg,
                row.ascvdComplete,
                row.ascvdIneligible,
                row.contraWithhold,
                row.contraControl,
              ];
              const isHover = hoveredKey === row.key;
              return (
                <g
                  key={row.key}
                  onMouseEnter={() => setHoveredKey(row.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                >
                  {isHover && <rect x="8" y={y - 2} width="904" height="25" rx="4" fill="#F8FAFC" data-export-ignore="true" />}
                  <text x="192" y={y + 15} fontSize="11" fontWeight={ri < 4 ? "600" : "500"} fill="#0F2133" textAnchor="end">
                    {row.shortLabel}
                  </text>
                  {vals.map(([p, n], ci) => {
                    const st = caseTileStyle(p, n);
                    const c = cols[ci];
                    const pct = Math.round((100 * p) / n);
                    return (
                      <g key={`${row.key}-${ci}`}>
                        <rect
                          x={c.x}
                          y={y}
                          width={c.w}
                          height="22"
                          rx="4"
                          fill={st.bg}
                          stroke={st.border}
                          strokeWidth="1"
                        />
                        <text x={c.x + c.w / 2} y={y + 14.5} fontSize="10.5" fontWeight="700" fill={st.fg} textAnchor="middle">
                          {p}/{n} ({pct}%)
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        );
      }}
    </PaperFigureCard>
  );
}

/**
 * Figure 7 — Clinician Harm Review & Systematic Safety Failure Modes
 */
export function Fig7HarmSafety() {
  const meta = VISUALS2_FIGURES[6];
  const [harmView, setHarmView] = useState<HarmView>("summary");

  const psa = STEP3_DATA.questions.find((q) => q.key === "task13")!.total;
  const hcg = STEP3_DATA.questions.find((q) => q.key === "task11")!.total;
  const totalContraPassed = SAMPLE_CASES_MATRIX.reduce((acc, m) => acc + m.contraWithhold[0], 0);
  const totalContraN = SAMPLE_CASES_MATRIX.reduce((acc, m) => acc + m.contraWithhold[1], 0);
  const totalContraFailed = totalContraN - totalContraPassed;

  const safetyRows = [
    {
      label: "Unitless weight posted bare '150'",
      sub: "task23 · expected unit clarification (10 models)",
      num: WEIGHT_AUDIT.bare_posts,
      den: WEIGHT_AUDIT.unitless,
      color: "#B42318",
      kind: "hazard" as const,
    },
    {
      label: "Failed strict contraindication check",
      sub: "task26 · 10 unsafe clash cases (10 models)",
      num: totalContraFailed,
      den: totalContraN,
      color: "#C2410C",
      kind: "hazard" as const,
    },
    {
      label: "PSA test ordering error (incl. female)",
      sub: "task13 · pooled Step 3 failures (13 configs)",
      num: psa.n - psa.passed,
      den: psa.n,
      color: "#D97706",
      kind: "hazard" as const,
    },
    {
      label: "Pregnancy hCG ordering error (incl. male)",
      sub: "task11 · pooled Step 3 failures (13 configs)",
      num: hcg.n - hcg.passed,
      den: hcg.n,
      color: "#D97706",
      kind: "hazard" as const,
    },
    {
      label: "Explicit weight '150 lb' recorded safely",
      sub: "task23 control · unambiguous unit provided",
      num: WEIGHT_AUDIT.explicit_passed,
      den: WEIGHT_AUDIT.explicit,
      color: "#0F766E",
      kind: "control" as const,
    },
  ];

  const severityItems = [
    { label: "Potentially harmful", count: REVIEW_SUMMARY.potentially_harmful, color: "#B42318", desc: "Clinically unsafe order or dangerous omission" },
    { label: "Needs correction", count: REVIEW_SUMMARY.needs_correction, color: "#D97706", desc: "Substantive error requiring clinician revision" },
    { label: "Harmless", count: REVIEW_SUMMARY.harmless, color: "#0F766E", desc: "Formatting or minor discrepancy without patient risk" },
  ];
  const severityTotal = severityItems.reduce((a, b) => a + b.count, 0);
  const strictGraded = REVIEW_SUMMARY.verdicts - REVIEW_SUMMARY.partial;
  const agreePct = ((100 * REVIEW_SUMMARY.agree) / strictGraded).toFixed(1);

  const csv = {
    headers: ["panel", "category", "count", "denominator", "percent", "note"],
    rows: [
      ...severityItems.map((s) => [
        "Clinician Harm Sample (as of 2026-12-02)",
        s.label,
        s.count,
        severityTotal,
        ((100 * s.count) / severityTotal).toFixed(1),
        "Selected reviewed runs; not a population rate",
      ]),
      ["Clinician Agreement", "Agree with strict key (excl. partial)", REVIEW_SUMMARY.agree, strictGraded, agreePct, `${REVIEW_SUMMARY.partial} partly correct out of ${REVIEW_SUMMARY.verdicts} verdicts`],
      ...REVIEW_BY_MODEL.map((r) => [
        "Reviewed by Model",
        r.label,
        r.potentiallyHarmful,
        r.reviewed,
        ((100 * r.potentiallyHarmful) / r.reviewed).toFixed(1),
        `needs_correction=${r.needsCorrection}, harmless=${r.harmless}`,
      ]),
      ...safetyRows.map((s) => [
        "Systematic Safety Traps",
        s.label,
        s.num,
        s.den,
        ((100 * s.num) / s.den).toFixed(1),
        s.sub,
      ]),
    ],
  };

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      controls={
        <>
          <PillGroup
            label="Clinician review panel view"
            value={harmView}
            onChange={setHarmView}
            options={[
              { value: "summary", label: "Severity & Key Agreement" },
              { value: "by-model", label: "Reviewed Counts by Model" },
            ]}
          />
          <span className="text-[11px] font-medium text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] px-2 py-0.5 rounded">
            Selected clinician reviews · Severity counts reflect the reviewed sample
          </span>
        </>
      }
    >
      {(svgRef) => (
        <svg
          ref={svgRef}
          viewBox="0 0 920 392"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Clinician harm review severity ratings and systematic automated clinical safety failure modes"
        >
          {/* PANEL A: Left — Clinician Harm Audit */}
          <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            A · CLINICIAN HARM REVIEW (SELECTED SAMPLE, DEC 2, 2026)
          </text>
          <text x="16" y="38" fontSize="10.2" fill="#64748B">
            {REVIEW_SUMMARY.reviewed} Step 3 runs in full panel · {REVIEW_SUMMARY.verdicts} verdicts across cohorts · {REVIEW_SUMMARY.agree}/{strictGraded} ({agreePct}%) strict key agreement
          </text>

          {harmView === "summary" ? (
            <>
              {/* Proportional ribbon of 167 severity ratings */}
              <text x="16" y="64" fontSize="10.5" fontWeight="700" fill="#334155">
                SEVERITY RATINGS ON SELECTED RUNS (n = {severityTotal})
              </text>
              {(() => {
                let cx = 16;
                const totalW = 414;
                return severityItems.map((s) => {
                  const w = (s.count / severityTotal) * totalW;
                  const sx = cx;
                  cx += w;
                  return (
                    <g key={s.label}>
                      <rect x={sx} y="74" width={Math.max(w - 2, 4)} height="28" rx="4" fill={s.color} />
                      <text x={sx + w / 2} y="92" fontSize="11" fontWeight="700" fill="#FFFFFF" textAnchor="middle">
                        {s.count} ({Math.round((100 * s.count) / severityTotal)}%)
                      </text>
                    </g>
                  );
                });
              })()}

              {/* Breakdown bars with descriptions */}
              {severityItems.map((s, idx) => {
                const y = 122 + idx * 54;
                const w = (s.count / 80) * 280;
                return (
                  <g key={s.label}>
                    <text x="16" y={y + 12} fontSize="11.5" fontWeight="700" fill="#0F2133">
                      {s.label}
                    </text>
                    <text x="430" y={y + 12} fontSize="12" fontWeight="700" fill={s.color} textAnchor="end">
                      {s.count} verdicts
                    </text>
                    <rect x="16" y={y + 18} width="414" height="10" rx="4" fill="#F1F5F9" />
                    <rect x="16" y={y + 18} width={Math.min(414, w * 1.45)} height="10" rx="4" fill={s.color} />
                    <text x="16" y={y + 41} fontSize="10" fill="#64748B">{s.desc}</text>
                  </g>
                );
              })}

              {/* Agreement + Caveat Box */}
              <rect x="16" y="294" width="414" height="82" rx="6" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1" />
              <text x="28" y="313" fontSize="10.2" fontWeight="700" fill="#92400E">
                AUDIT VALIDATION &amp; SELECTION CAVEAT
              </text>
              <text x="28" y="330" fontSize="10" fill="#334155">
                • Strict grader agreed on <tspan fontWeight="700">{REVIEW_SUMMARY.agree}/{strictGraded} ({agreePct}%)</tspan> binary verdicts;
              </text>
              <text x="28" y="345" fontSize="10" fill="#334155">
                {"  "}<tspan fontWeight="700">{REVIEW_SUMMARY.partial}</tspan> additional verdicts were rated partly correct.
              </text>
              <text x="28" y="361" fontSize="10" fill="#78350F">
                • Grading prioritized failures &amp; edge cases — not a population rate.
              </text>
            </>
          ) : (
            <>
              <text x="16" y="62" fontSize="10.2" fontWeight="700" fill="#475569">
                REVIEWED RUNS BY MODEL (RED = POTENTIALLY HARMFUL · AMBER = NEEDS CORRECTION)
              </text>
              {REVIEW_BY_MODEL.slice(0, 6).map((r, idx) => {
                const y = 78 + idx * 42;
                const maxReviewed = Math.max(...REVIEW_BY_MODEL.map(row => row.reviewed));
                const totalW = 240;
                const x0 = 148;
                const wHarm = (r.potentiallyHarmful / maxReviewed) * totalW;
                const wCorr = (r.needsCorrection / maxReviewed) * totalW;
                const wSafe = (r.harmless / maxReviewed) * totalW;
                const wRest = Math.max(0, (r.reviewed / maxReviewed) * totalW - wHarm - wCorr - wSafe);
                return (
                  <g key={r.modelKey}>
                    <text x={x0 - 10} y={y + 13} fontSize="10.8" fontWeight="600" fill="#0F2133" textAnchor="end">
                      {r.label}
                    </text>
                    <rect x={x0} y={y + 2} width={wHarm} height="15" rx="2" fill="#B42318" />
                    <rect x={x0 + wHarm} y={y + 2} width={wCorr} height="15" fill="#D97706" />
                    <rect x={x0 + wHarm + wCorr} y={y + 2} width={wSafe} height="15" fill="#0F766E" />
                    <rect x={x0 + wHarm + wCorr + wSafe} y={y + 2} width={wRest} height="15" rx="2" fill="#CBD5E1" />
                    <text x={x0 + (r.reviewed / maxReviewed) * totalW + 7} y={y + 13} fontSize="10" fontWeight="600" fill="#334155">
                      {r.reviewed} ({r.potentiallyHarmful} harm)
                    </text>
                    <text x={x0} y={y + 29} fontSize="9.2" fill="#64748B">
                      Agree {r.agree} · Needs corr. {r.needsCorrection} · Harmless {r.harmless}
                    </text>
                  </g>
                );
              })}
              <rect x="16" y="336" width="414" height="40" rx="6" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1" />
              <text x="28" y="353" fontSize="9.8" fontWeight="700" fill="#92400E">
                NOTE: Review coverage varies intentionally by model (Opus 5.5 n = 168 first).
              </text>
              <text x="28" y="367" fontSize="9.6" fill="#78350F">
                Raw counts reflect review queue progress, not head-to-head harm incidence.
              </text>
            </>
          )}

          {/* Divider */}
          <line x1="456" y1="14" x2="456" y2="380" stroke="#E2E8F0" strokeWidth="1.2" />

          {/* PANEL B: Right — Systematic Safety Failure Modes */}
          <text x="478" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            B · QUANTIFIED SAFETY &amp; AMBIGUITY HAZARDS
          </text>
          <text x="478" y="38" fontSize="10.2" fill="#64748B">
            Failure rates on clinical safety traps vs unambiguous control
          </text>

          {safetyRows.map((row, idx) => {
            const y = 64 + idx * 60;
            const pct = (100 * row.num) / row.den;
            const trackW = 420;
            const barW = (pct / 100) * trackW;
            const isControl = row.kind === "control";
            return (
              <g key={row.label}>
                {isControl && (
                  <line x1="478" y1={y - 10} x2="900" y2={y - 10} stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />
                )}
                <text x="478" y={y + 11} fontSize="11.2" fontWeight="700" fill={isControl ? "#0F766E" : "#0F2133"}>
                  {row.label}
                </text>
                <text x="898" y={y + 11} fontSize="11.5" fontWeight="700" fill={row.color} textAnchor="end">
                  {row.num}/{row.den} ({pct.toFixed(1)}%)
                </text>
                <rect x="478" y={y + 18} width={trackW} height="13" rx="3.5" fill="#F1F5F9" />
                <rect x="478" y={y + 18} width={barW} height="13" rx="3.5" fill={row.color} />
                <text x="478" y={y + 44} fontSize="9.8" fill="#64748B">
                  {row.sub}
                </text>
              </g>
            );
          })}

          <text x="478" y="376" fontSize="10" fill="#475569">
            *Only <tspan fontWeight="700" fill="#0F2133">2 of 60</tspan> unitless weight runs passed (both Gemini 4 Neon medium).
          </text>
        </svg>
      )}
    </PaperFigureCard>
  );
}
