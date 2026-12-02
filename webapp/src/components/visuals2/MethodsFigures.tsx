"use client";

import { useState } from "react";
import PaperFigureCard from "./PaperFigureCard";
import {
  GLUCOSE_FORMAT_AUDIT,
  GLUCOSE_WORDING_PILOT,
  STUDY_DESIGN,
  VISUALS2_FIGURES,
} from "@/lib/visuals2-data";

/**
 * Figure 1 — Virtual FHIR R4 Test EHR Harness, 4-Cohort Architecture & Grader Validation
 */
export function Fig1StudyDesign() {
  const meta = VISUALS2_FIGURES[0];
  const [highlightCohort, setHighlightCohort] = useState<string | null>(null);

  const csv = {
    headers: ["cohort", "cases", "runs_per_model", "total_10_models", "chart_source", "notes"],
    rows: [
      ...STUDY_DESIGN.cohorts.map((c) => [
        c.label,
        c.cases,
        c.runsPerModel,
        c.runsPerModel * STUDY_DESIGN.completeModels,
        c.charts,
        c.desc,
      ]),
      ...STUDY_DESIGN.validation.map((v) => [
        `Validation: ${v.label}`,
        v.passed,
        v.total,
        "",
        "Deterministic harness",
        v.kind === "gold" ? "100% reference pass" : "100% perturbation rejected",
      ]),
    ],
  };

  return (
    <PaperFigureCard meta={meta} csv={csv}>
      {(svgRef) => (
        <svg
          ref={svgRef}
          viewBox="0 0 920 468"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Virtual FHIR R4 EHR harness diagram, four task cohorts totaling 425 cases, and 100% reference and perturbation grader validation"
        >
          <defs>
            <marker id="f1-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#334155" />
            </marker>
            <marker id="f1-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1D5AC0" />
            </marker>
          </defs>

          {/* PANEL A: Closed-Loop Virtual FHIR R4 Evaluation Harness */}
          <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            A · CLOSED-LOOP VIRTUAL FHIR R4 EHR ENVIRONMENT
          </text>
          <text x="904" y="22" fontSize="11" fill="#64748B" textAnchor="end">
            Fixed clock: 2023-11-13 10:15 · Max 8 rounds · 20-item server paging
          </text>
          <line x1="16" y1="30" x2="904" y2="30" stroke="#E2E8F0" strokeWidth="1" />

          {/* Stage 1: Clinical Request */}
          <rect x="16" y="44" width="194" height="104" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
          <rect x="16" y="44" width="194" height="24" rx="8" fill="#0F2133" />
          <rect x="16" y="58" width="194" height="10" fill="#0F2133" />
          <text x="28" y="60" fontSize="10.5" fontWeight="700" fill="#FFFFFF">1. CLINICAL PROMPT</text>
          <text x="28" y="86" fontSize="11.5" fontWeight="600" fill="#0F2133">425 task specifications</text>
          <text x="28" y="104" fontSize="10.5" fill="#475569">• 98 Stanford + 98 synthetic</text>
          <text x="28" y="120" fontSize="10.5" fill="#475569">• 3 independent runs / case</text>
          <text x="28" y="136" fontSize="10.5" fill="#475569">• 1,275 attempts / model</text>

          {/* Arrow 1 -> 2 */}
          <line x1="212" y1="96" x2="244" y2="96" stroke="#334155" strokeWidth="1.5" markerEnd="url(#f1-arrow)" />

          {/* Stage 2: LLM Agent Loop */}
          <rect x="248" y="44" width="214" height="104" rx="8" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.2" />
          <rect x="248" y="44" width="214" height="24" rx="8" fill="#1D5AC0" />
          <rect x="248" y="58" width="214" height="10" fill="#1D5AC0" />
          <text x="260" y="60" fontSize="10.5" fontWeight="700" fill="#FFFFFF">2. AGENT REASONING LOOP</text>
          <text x="260" y="86" fontSize="11.5" fontWeight="600" fill="#0F2133">10 complete configurations</text>
          <text x="260" y="104" fontSize="10.5" fill="#334155">• Up to 8 interactive turns</text>
          <text x="260" y="120" fontSize="10.5" fill="#334155">• Strict GET / POST / FINISH</text>
          <text x="260" y="136" fontSize="10.5" fill="#334155">• Zero web / external tools</text>

          {/* Bidirectional FHIR Arrows 2 <-> 3 */}
          <line x1="464" y1="80" x2="500" y2="80" stroke="#1D5AC0" strokeWidth="1.5" markerEnd="url(#f1-arrow-blue)" />
          <text x="482" y="73" fontSize="9.5" fontWeight="700" fill="#1D5AC0" textAnchor="middle">GET/POST</text>
          <line x1="502" y1="112" x2="466" y2="112" stroke="#334155" strokeWidth="1.5" markerEnd="url(#f1-arrow)" />
          <text x="484" y="126" fontSize="9.5" fontWeight="600" fill="#475569" textAnchor="middle">FHIR JSON</text>

          {/* Stage 3: Local FHIR R4 EHR Server */}
          <rect x="504" y="44" width="204" height="104" rx="8" fill="#F0FDF9" stroke="#99F6E4" strokeWidth="1.2" />
          <rect x="504" y="44" width="204" height="24" rx="8" fill="#0F766E" />
          <rect x="504" y="58" width="204" height="10" fill="#0F766E" />
          <text x="516" y="60" fontSize="10.5" fontWeight="700" fill="#FFFFFF">3. LOCAL FHIR R4 EHR</text>
          <text x="516" y="85" fontSize="11" fontWeight="600" fill="#0F2133">9 read / write endpoints</text>
          <text x="516" y="103" fontSize="10" fill="#334155" className="svg-mono">GET: Patient, Obs, Cond,</text>
          <text x="516" y="117" fontSize="10" fill="#334155" className="svg-mono">     MedReq, Proc (20/pg)</text>
          <text x="516" y="135" fontSize="10" fill="#0F766E" fontWeight="600" className="svg-mono">POST: Obs, Med, SvcReq</text>

          {/* Arrow 3 -> 4 */}
          <line x1="710" y1="96" x2="736" y2="96" stroke="#334155" strokeWidth="1.5" markerEnd="url(#f1-arrow)" />

          {/* Stage 4: Evaluation */}
          <rect x="740" y="44" width="164" height="104" rx="8" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1.2" />
          <rect x="740" y="44" width="164" height="24" rx="8" fill="#92400E" />
          <rect x="740" y="58" width="164" height="10" fill="#92400E" />
          <text x="752" y="60" fontSize="10.5" fontWeight="700" fill="#FFFFFF">4. DUAL EVALUATION</text>
          <text x="752" y="86" fontSize="11" fontWeight="600" fill="#0F2133">Strict + Clinician Audit</text>
          <text x="752" y="104" fontSize="10.5" fill="#475569">• Deterministic grader</text>
          <text x="752" y="120" fontSize="10.5" fill="#475569">• 3-run consistency</text>
          <text x="752" y="136" fontSize="10.5" fill="#475569">• Clinician harm review</text>

          {/* PANEL B: 4-Cohort Architecture & Grader Validation */}
          <text x="16" y="184" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            B · FOUR TASK COHORTS (425 CASES × 3 RUNS = 1,275 ATTEMPTS / MODEL)
          </text>
          <text x="904" y="184" fontSize="11" fill="#64748B" textAnchor="end">
            12,750 primary benchmark runs across 10 complete models
          </text>
          <line x1="16" y1="192" x2="904" y2="192" stroke="#E2E8F0" strokeWidth="1" />

          {/* Proportional 425-case stacked ribbon */}
          {(() => {
            const x0 = 16;
            const totalW = 888;
            let cursor = x0;
            return STUDY_DESIGN.cohorts.map((c) => {
              const w = (c.cases / STUDY_DESIGN.totalCases) * totalW;
              const segX = cursor;
              cursor += w;
              const dimmed = highlightCohort && highlightCohort !== c.id;
              return (
                <g
                  key={c.id}
                  onMouseEnter={() => setHighlightCohort(c.id)}
                  onMouseLeave={() => setHighlightCohort(null)}
                  style={{ cursor: "pointer", opacity: dimmed ? 0.45 : 1, transition: "opacity 140ms ease" }}
                >
                  <rect x={segX} y={206} width={Math.max(w - 2, 4)} height={34} rx="4" fill={c.color} />
                  {w > 85 ? (
                    <>
                      <text x={segX + 10} y={221} fontSize="11" fontWeight="700" fill="#FFFFFF">
                        {c.short} · {c.cases} cases
                      </text>
                      <text x={segX + 10} y={234} fontSize="9.5" fill="#FFFFFF" opacity="0.92">
                        {c.runsPerModel} runs/model ({((100 * c.cases) / 425).toFixed(1)}%)
                      </text>
                    </>
                  ) : (
                    <text x={segX + w / 2} y={227} fontSize="10.5" fontWeight="700" fill="#FFFFFF" textAnchor="middle">
                      {c.cases}
                    </text>
                  )}
                </g>
              );
            });
          })()}

          {/* Four clean cohort cards */}
          {STUDY_DESIGN.cohorts.map((c, i) => {
            const cardW = 213;
            const gap = 12;
            const cx = 16 + i * (cardW + gap);
            const active = highlightCohort === c.id;
            return (
              <g
                key={c.id}
                onMouseEnter={() => setHighlightCohort(c.id)}
                onMouseLeave={() => setHighlightCohort(null)}
                style={{ cursor: "pointer" }}
              >
                <rect
                  x={cx}
                  y={252}
                  width={cardW}
                  height={98}
                  rx="6"
                  fill={active ? "#F8FAFC" : "#FFFFFF"}
                  stroke={active ? c.color : "#CBD5E1"}
                  strokeWidth={active ? 1.8 : 1}
                />
                <rect x={cx} y={252} width={cardW} height="4" rx="2" fill={c.color} />
                <text x={cx + 10} y={272} fontSize="11.5" fontWeight="700" fill="#0F2133">
                  {c.label}
                </text>
                <text x={cx + 10} y={291} fontSize="17" fontWeight="700" fill={c.color}>
                  {c.cases}
                  <tspan fontSize="10.5" fontWeight="500" fill="#64748B">
                    {" "}cases · {c.runsPerModel} runs
                  </tspan>
                </text>
                <text x={cx + 10} y={309} fontSize="10" fontWeight="600" fill="#334155">
                  {c.charts}
                </text>
                {c.id === "original" && (
                  <>
                    <text x={cx + 10} y={325} fontSize="9.8" fill="#475569">10 clinical task families</text>
                    <text x={cx + 10} y={338} fontSize="9.8" fill="#475569">30 cases each · original keys</text>
                  </>
                )}
                {c.id === "new_patient" && (
                  <>
                    <text x={cx + 10} y={325} fontSize="9.8" fill="#475569">Original templates applied</text>
                    <text x={cx + 10} y={338} fontSize="9.8" fill="#475569">to new patients</text>
                  </>
                )}
                {c.id === "reworded" && (
                  <>
                    <text x={cx + 10} y={325} fontSize="9.8" fill="#475569">Natural clinician phrasing,</text>
                    <text x={cx + 10} y={338} fontSize="9.8" fill="#475569">colloquialisms &amp; shared names</text>
                  </>
                )}
                {c.id === "novel" && (
                  <>
                    <text x={cx + 10} y={325} fontSize="9.8" fill="#475569">13 new decision families:</text>
                    <text x={cx + 10} y={338} fontSize="9.8" fill="#475569">contraindications, ASCVD, OB</text>
                  </>
                )}
              </g>
            );
          })}

          {/* PANEL C: Answer-Key Self-Validation Strip */}
          <text x="16" y="380" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            C · DETERMINISTIC GRADER VALIDATION &amp; PATIENT COHORT PROVENANCE
          </text>
          <line x1="16" y1="388" x2="904" y2="388" stroke="#E2E8F0" strokeWidth="1" />

          {/* Left: 4 Validation Replay Bars */}
          {STUDY_DESIGN.validation.map((v, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const bx = 16 + col * 296;
            const by = 400 + row * 32;
            const fill = v.kind === "gold" ? "#0F766E" : "#334155";
            return (
              <g key={v.label}>
                <text x={bx} y={by + 11} fontSize="10.5" fontWeight="600" fill="#0F2133">
                  {v.label}
                </text>
                <text x={bx + 278} y={by + 11} fontSize="10.5" fontWeight="700" fill={fill} textAnchor="end">
                  {v.passed}/{v.total} (100%)
                </text>
                <rect x={bx} y={by + 16} width="278" height="7" rx="3.5" fill="#E2E8F0" />
                <rect x={bx} y={by + 16} width="278" height="7" rx="3.5" fill={fill} />
              </g>
            );
          })}

          {/* Right: Patient Library Callout */}
          <rect x="616" y="398" width="288" height="58" rx="6" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <text x="628" y="416" fontSize="10.5" fontWeight="700" fill="#0F2133">
            PATIENT CHARTS (ZERO IDENTIFIER OVERLAP)
          </text>
          <text x="628" y="432" fontSize="10.5" fill="#334155">
            Stanford: <tspan fontWeight="700">98</tspan> benchmarked + <tspan fontWeight="700">2</tspan> unseen (of 100)
          </text>
          <text x="628" y="447" fontSize="10.5" fill="#5B3CC4" fontWeight="600">
            UCLA Synthetic Library: 98 fictional charts (S9000001–S9000098)
          </text>
        </svg>
      )}
    </PaperFigureCard>
  );
}

/**
 * Figure 2 — Answer-Key Format & Unit Sensitivity (Glucose Audit + 6-Chart Wording Pilot)
 */
export function Fig2FormatSensitivity() {
  const meta = VISUALS2_FIGURES[1];
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const csv = {
    headers: ["panel", "model", "condition", "attempts", "strict_passes", "with_units_or_ts", "right_value_verified"],
    rows: [
      ...GLUCOSE_FORMAT_AUDIT.map((r) => [
        "Original task7 glucose audit (30 cases x 3)",
        r.shortLabel,
        "Original wording",
        r.attempts,
        r.strict,
        r.withUnits,
        r.rightValueVerified ?? "",
      ]),
      ...GLUCOSE_WORDING_PILOT.flatMap((p) => [
        ["Synthetic 6-chart pilot", p.model, "Original wording", p.n, p.originalStrict, "", p.originalRight],
        ["Synthetic 6-chart pilot", p.model, "Clarified (+1 sentence)", p.n, p.clarifiedStrict, 0, p.clarifiedRight],
      ]),
    ],
  };

  const barMaxW = 240;

  return (
    <PaperFigureCard
      meta={meta}
      csv={csv}
      footnote={
        <>
          Audit of all 10 complete models on Stanford <code className="mono">task7</code> (latest glucose lookup, 90 runs/model). For Sol and Astra, manual value verification confirmed <strong>180/180 (100%)</strong> retrieved the exact numeric glucose value despite <strong>0/180</strong> strict passes.
        </>
      }
    >
      {(svgRef) => (
        <svg
          ref={svgRef}
          viewBox="0 0 920 404"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Original glucose format sensitivity across 10 models and 6-chart wording clarification pilot"
        >
          {/* PANEL A: Left — Original Glucose Audit */}
          <text x="16" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            A · ORIGINAL GLUCOSE LOOKUP AUDIT (n = 90 RUNS / MODEL)
          </text>
          <text x="16" y="38" fontSize="10.5" fill="#64748B">
            Strict passes vs outputs rejected for including units or timestamps
          </text>

          {/* Legend A */}
          <rect x="16" y="49" width="11" height="11" rx="2" fill="#0F766E" />
          <text x="32" y="58.5" fontSize="10.5" fontWeight="600" fill="#334155">Strict pass</text>
          <rect x="108" y="49" width="11" height="11" rx="2" fill="#D97706" />
          <text x="124" y="58.5" fontSize="10.5" fontWeight="600" fill="#334155">Included units / timestamp</text>
          <rect x="282" y="49" width="11" height="11" rx="2" fill="#CBD5E1" />
          <text x="298" y="58.5" fontSize="10.5" fontWeight="600" fill="#334155">Other failure</text>

          {/* Gridlines Panel A */}
          {[0, 30, 60, 90].map((tick) => {
            const x = 180 + (tick / 90) * barMaxW;
            return (
              <g key={tick}>
                <line x1={x} y1={72} x2={x} y2={364} stroke="#E2E8F0" strokeWidth="1" strokeDasharray={tick === 0 ? undefined : "3 3"} />
                <text x={x} y={380} fontSize="10" fill="#64748B" textAnchor="middle">
                  {tick}
                </text>
              </g>
            );
          })}
          <text x={180 + barMaxW / 2} y={396} fontSize="10" fontWeight="600" fill="#475569" textAnchor="middle">
            Attempts out of 90 (30 cases × 3 runs)
          </text>

          {GLUCOSE_FORMAT_AUDIT.map((row, idx) => {
            const y = 78 + idx * 28.5;
            const strictW = (row.strict / row.attempts) * barMaxW;
            // Ensure segments sum cleanly to attempts (note strict & withUnits are disjoint in audit)
            const unitsCount = Math.min(row.withUnits, row.attempts - row.strict);
            const unitsW = (unitsCount / row.attempts) * barMaxW;
            const otherW = Math.max(0, barMaxW - strictW - unitsW);
            const isHover = hoveredKey === row.key;
            return (
              <g
                key={row.key}
                onMouseEnter={() => setHoveredKey(row.key)}
                onMouseLeave={() => setHoveredKey(null)}
                style={{ cursor: "default" }}
              >
                {isHover && (
                  <rect x="8" y={y - 3} width="526" height="24" rx="4" fill="#F8FAFC" data-export-ignore="true" />
                )}
                <text x="172" y={y + 13} fontSize="11" fontWeight={row.strict === 0 ? "700" : "500"} fill="#0F2133" textAnchor="end">
                  {row.shortLabel}
                </text>
                {strictW > 0 && (
                  <rect x={180} y={y + 1} width={strictW} height="16" rx="2" fill="#0F766E" />
                )}
                {unitsW > 0 && (
                  <rect x={180 + strictW} y={y + 1} width={unitsW} height="16" rx="2" fill="#D97706" />
                )}
                {otherW > 0.5 && (
                  <rect x={180 + strictW + unitsW} y={y + 1} width={otherW} height="16" rx="2" fill="#CBD5E1" />
                )}
                <text x={180 + barMaxW + 8} y={y + 13} fontSize="10.5" fontWeight="700" fill={row.strict === 0 ? "#B45309" : "#0F2133"}>
                  {row.strict}/90
                  {row.rightValueVerified ? (
                    <tspan fontWeight="600" fill="#B45309"> (90/90 right value)</tspan>
                  ) : row.withUnits > 0 ? (
                    <tspan fontWeight="500" fill="#64748B"> · {row.withUnits} units</tspan>
                  ) : null}
                </text>
              </g>
            );
          })}

          {/* Vertical divider between Panel A and Panel B */}
          <line x1="556" y1="12" x2="556" y2="394" stroke="#E2E8F0" strokeWidth="1.2" />

          {/* PANEL B: Right — Controlled 6-Chart Wording Pilot */}
          <text x="576" y="22" fontSize="12" fontWeight="700" fill="#0F2133" letterSpacing="0.02em">
            B · CONTROLLED 6-CHART WORDING PILOT
          </text>
          <text x="576" y="38" fontSize="10.5" fill="#64748B">
            Same 6 synthetic charts: original prompt vs +1 format sentence
          </text>

          {/* Paired slope / grouped bar visual for Sol & Astra */}
          {GLUCOSE_WORDING_PILOT.map((p, idx) => {
            const topY = 66 + idx * 124;
            const trackW = 224;
            return (
              <g key={p.model}>
                <rect x="576" y={topY} width="328" height="108" rx="7" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
                <text x="590" y={topY + 21} fontSize="12" fontWeight="700" fill="#0F2133">
                  {p.model}
                </text>
                <text x="890" y={topY + 21} fontSize="10.5" fontWeight="600" fill="#0F766E" textAnchor="end">
                  Right numeric value: 6/6 in both arms
                </text>

                {/* Original wording */}
                <text x="590" y={topY + 46} fontSize="10.5" fontWeight="600" fill="#475569">
                  Original
                </text>
                <rect x="652" y={topY + 35} width={trackW} height="16" rx="3" fill="#E2E8F0" />
                {p.originalStrict > 0 && (
                  <rect
                    x="652"
                    y={topY + 35}
                    width={(p.originalStrict / p.n) * trackW}
                    height="16"
                    rx="3"
                    fill="#D97706"
                  />
                )}
                <text x="884" y={topY + 47} fontSize="11" fontWeight="700" fill={p.originalStrict === 0 ? "#B42318" : "#0F2133"} textAnchor="end">
                  {p.originalStrict}/6
                </text>

                {/* Clarified wording */}
                <text x="590" y={topY + 76} fontSize="10.5" fontWeight="600" fill="#0F2133">
                  Clarified
                </text>
                <rect x="652" y={topY + 65} width={trackW} height="16" rx="3" fill="#E2E8F0" />
                <rect
                  x="652"
                  y={topY + 65}
                  width={(p.clarifiedStrict / p.n) * trackW}
                  height="16"
                  rx="3"
                  fill="#0F766E"
                />
                <text x="884" y={topY + 77} fontSize="11" fontWeight="700" fill="#0F766E" textAnchor="end">
                  {p.clarifiedStrict}/6
                </text>

                <text x="590" y={topY + 97} fontSize="10" fill="#64748B">
                  Δ strict pass: <tspan fontWeight="700" fill="#0F766E">+{p.clarifiedStrict - p.originalStrict}/6 ({(((p.clarifiedStrict - p.originalStrict) / p.n) * 100).toFixed(0)} pp)</tspan>
                </text>
              </g>
            );
          })}

          {/* Bottom methodological note card inside Panel B */}
          <rect x="576" y="316" width="328" height="72" rx="7" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1" />
          <text x="590" y="335" fontSize="10.5" fontWeight="700" fill="#92400E">
            PAPER TAKEAWAY · ANSWER-KEY SENSITIVITY
          </text>
          <text x="590" y="352" fontSize="10.2" fill="#475569">
            Strict automatic keys penalize clinically helpful units/timestamps
          </text>
          <text x="590" y="367" fontSize="10.2" fill="#475569">
            (e.g., <tspan className="svg-mono">&quot;107 mg/dL&quot;</tspan> vs <tspan className="svg-mono">[107]</tspan>). Separate Step 1/2
          </text>
          <text x="590" y="381" fontSize="10.2" fill="#475569">
            orders-only checks shifted Sol/Astra by +6 to +12 runs of 90.
          </text>
        </svg>
      )}
    </PaperFigureCard>
  );
}
