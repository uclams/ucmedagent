"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Shows a MedAgentBench action task in a virtual FHIR R4 EHR using synthetic patient S9000001.
 */
export function EhrAgentDiagram() {
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `${uid}-${name}`;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const stopped = paused || reducedMotion;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof svg.pauseAnimations !== "function") return;
    if (reducedMotion) svg.setCurrentTime(0);
    if (stopped) svg.pauseAnimations();
    else svg.unpauseAnimations();
  }, [reducedMotion, stopped]);

  return (
    <figure className="w-full">
      <div
        className="ehr-diagram card overflow-x-auto rounded-2xl"
        style={{ boxShadow: "var(--shadow-sm)" }}
        data-paused={stopped ? "true" : "false"}
        tabIndex={0}
        role="region"
        aria-label="EHR workflow diagram"
      >
        <svg
          ref={svgRef}
          viewBox="0 0 960 456"
          className="block h-auto w-full min-w-[760px] sm:min-w-0"
          role="img"
          aria-labelledby={id("title")}
          aria-describedby={id("desc")}
        >
          <title id={id("title")}>Clinical agents operating inside a virtual FHIR R4 EHR</title>
          <desc id={id("desc")}>
            Diagram of a MedAgentBench clinical agent reading an instruction for synthetic patient S9000001,
            querying serum magnesium via FHIR Observation, identifying a low 1.3 mg/dL result,
            placing an intravenous 2 g magnesium sulfate MedicationRequest over 2 hours, and passing deterministic grading.
          </desc>

          <defs>
            <filter id={id("shadow")} x="-6%" y="-6%" width="112%" height="118%">
              <feDropShadow dx="0" dy="2" stdDeviation="3.5" floodColor="#000000" floodOpacity="0.06" />
            </filter>

            <pattern id={id("dots")} width="18" height="18" patternUnits="userSpaceOnUse">
              <circle cx="9" cy="9" r="0.9" fill="var(--border)" />
            </pattern>

            <marker id={id("arr-muted")} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M1 1.2 L6.5 4 L1 6.8" fill="none" stroke="var(--subtle)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </marker>
            <marker id={id("arr-accent")} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M1 1.2 L6.5 4 L1 6.8" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </marker>
            <marker id={id("arr-warn")} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M1 1.2 L6.5 4 L1 6.8" fill="none" stroke="var(--warn)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </marker>
            <marker id={id("arr-ok")} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M1 1.2 L6.5 4 L1 6.8" fill="none" stroke="var(--ok)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </marker>

            <path id={id("path-intake")} d="M 177 170 L 177 194" />
            <path id={id("path-get")} d="M 322 270 C 350 270, 350 208, 378 208 L 510 208" />
            <path id={id("path-res")} d="M 514 232 C 488 232, 488 282, 462 282 L 374 282 C 348 282, 348 314, 326 314" />
            <path id={id("path-post")} d="M 322 357 L 510 357" />
          </defs>

          {/* Canvas */}
          <rect x="0" y="0" width="960" height="456" fill="var(--panel)" />

          {/* Subtle dot grid behind API conduit */}
          <rect x="318" y="74" width="200" height="318" rx="8" fill={`url(#${id("dots")})`} opacity="0.7" />

          {/* Header */}
          <g>
            <circle cx="36" cy="24" r="3.2" fill="var(--accent)" />
            <text x="46" y="27.5" fontSize="10" fontWeight="600" letterSpacing="1.1" fill="var(--accent)">
              MEDAGENTBENCH · FHIR R4
            </text>
            <text x="32" y="50" fontSize="17" fontWeight="600" letterSpacing="-0.25" fill="var(--fg)">
              Autonomous Clinical Reasoning in a Virtual EHR
            </text>

            {/* 4-phase live indicator */}
            <g transform="translate(604, 20)">
              <rect x="0" y="0" width="324" height="28" rx="14" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
              <rect className="ehr-ph-1" x="3" y="3" width="76" height="22" rx="11" fill="var(--fg)" />
              <rect className="ehr-ph-2" x="83" y="3" width="78" height="22" rx="11" fill="var(--accent)" />
              <rect className="ehr-ph-3" x="165" y="3" width="78" height="22" rx="11" fill="var(--warn)" />
              <rect className="ehr-ph-4" x="247" y="3" width="74" height="22" rx="11" fill="var(--ok)" />

              <text className="ehr-ph-1-txt" x="41" y="17.5" textAnchor="middle" fontSize="10.5" fontWeight="600">01 Task</text>
              <text className="ehr-ph-2-txt" x="122" y="17.5" textAnchor="middle" fontSize="10.5" fontWeight="600">02 Query</text>
              <text className="ehr-ph-3-txt" x="204" y="17.5" textAnchor="middle" fontSize="10.5" fontWeight="600">03 Reason</text>
              <text className="ehr-ph-4-txt" x="284" y="17.5" textAnchor="middle" fontSize="10.5" fontWeight="600">04 Order</text>
            </g>
          </g>

          {/* Left Column — Card 1: Clinical Task */}
          <g filter={`url(#${id("shadow")})`}>
            <rect x="32" y="74" width="290" height="96" rx="12" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />
            <rect className="ehr-task-focus" x="32" y="74" width="290" height="96" rx="12" fill="none" stroke="var(--fg)" strokeWidth="1.6" />

            <text x="48" y="95" fontSize="10" fontWeight="600" letterSpacing="0.85" fill="var(--muted)">
              CLINICAL INSTRUCTION
            </text>
            <rect x="254" y="83" width="54" height="18" rx="9" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="0.8" />
            <text x="281" y="95" textAnchor="middle" fontSize="9.2" fontWeight="600" fill="var(--fg)">ACTION</text>

            <text x="48" y="118" fontSize="12" fill="var(--fg)">
              Check <tspan className="mono" fontSize="11.2" fontWeight="600" fill="var(--accent)">S9000001</tspan>’s serum Mg within 24h.
            </text>
            <text x="48" y="135" fontSize="12" fill="var(--fg)">If low, order IV magnesium replacement</text>
            <text x="48" y="152" fontSize="12" fill="var(--fg)">according to hospital dosing protocol.</text>
          </g>

          {/* Vertical connector */}
          <g>
            <line x1="177" y1="170" x2="177" y2="193" stroke="var(--subtle)" strokeWidth="1.4" markerEnd={`url(#${id("arr-muted")})`} />
            <g className="ehr-packet">
              <circle r="3" fill="var(--fg)" opacity="0">
                <animateMotion dur="12s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.11;0.17;1" calcMode="spline" keySplines="0 0 1 1; 0.4 0 0.2 1; 0 0 1 1">
                  <mpath href={`#${id("path-intake")}`} />
                </animateMotion>
                <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;0.10;0.12;0.16;0.18;1" />
              </circle>
            </g>
          </g>

          {/* Left Column — Card 2: Clinical AI Agent */}
          <g filter={`url(#${id("shadow")})`}>
            <rect x="32" y="196" width="290" height="196" rx="12" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />

            <g transform="translate(56, 221)">
              <circle cx="0" cy="0" r="12" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
              <circle className="ehr-orbit" cx="0" cy="0" r="12" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="18 58" strokeLinecap="round" />
              <circle cx="0" cy="0" r="4.2" fill="var(--fg)" />
            </g>

            <text x="77" y="218" fontSize="13.5" fontWeight="600" fill="var(--fg)">Clinical Agent</text>
            <text x="77" y="233" fontSize="10.5" fill="var(--muted)">Multi-turn tool loop · FHIR client</text>
            <line x1="46" y1="244" x2="308" y2="244" stroke="var(--rule)" strokeWidth="1" />

            {/* Step 1 */}
            <g className="ehr-step-1">
              <rect x="44" y="253" width="266" height="34" rx="7" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
              <rect className="ehr-step-1-hi" x="44" y="253" width="266" height="34" rx="7" fill="var(--panel)" stroke="var(--accent)" strokeWidth="1.5" />
              <rect x="52" y="261.5" width="36" height="17" rx="4" fill="var(--accent)" />
              <text x="70" y="273" textAnchor="middle" className="mono" fontSize="9" fontWeight="700" fill="var(--accent-fg)">GET</text>
              <text x="96" y="273.5" className="mono" fontSize="10" fill="var(--fg)">Observation?code=MG</text>
            </g>

            {/* Step 2 */}
            <g className="ehr-step-2">
              <rect x="44" y="296" width="266" height="36" rx="7" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
              <rect className="ehr-step-2-hi" x="44" y="296" width="266" height="36" rx="7" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="1.5" />
              <rect x="52" y="305.5" width="40" height="17" rx="4" fill="var(--warn)" />
              <text x="72" y="317" textAnchor="middle" className="mono" fontSize="8.8" fontWeight="700" fill="var(--panel)">RULE</text>
              <text x="100" y="311.5" fontSize="10.5" fontWeight="600" fill="var(--fg)">Mg 1.3 &lt; 1.5 mg/dL (&lt;24h)</text>
              <text x="100" y="324.5" fontSize="9.8" fill="var(--muted)">Select: MgSO₄ 2 g IV over 2h</text>
            </g>

            {/* Step 3 */}
            <g className="ehr-step-3">
              <rect x="44" y="341" width="266" height="36" rx="7" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
              <rect className="ehr-step-3-hi" x="44" y="341" width="266" height="36" rx="7" fill="var(--ok-soft)" stroke="var(--ok)" strokeWidth="1.5" />
              <rect x="52" y="350.5" width="40" height="17" rx="4" fill="var(--ok)" />
              <text x="72" y="362" textAnchor="middle" className="mono" fontSize="8.8" fontWeight="700" fill="var(--panel)">POST</text>
              <text x="100" y="356.5" className="mono" fontSize="10" fontWeight="600" fill="var(--fg)">MedicationRequest</text>
              <text x="100" y="369.5" fontSize="9.8" fill="var(--muted)">Submit structured FHIR order</text>
            </g>
          </g>

          {/* Center Conduit: Bidirectional FHIR R4 API Bus */}
          <g>
            <use href={`#${id("path-get")}`} fill="none" stroke="var(--border)" strokeWidth="1.5" markerEnd={`url(#${id("arr-muted")})`} />
            <use href={`#${id("path-res")}`} fill="none" stroke="var(--border)" strokeWidth="1.5" markerEnd={`url(#${id("arr-muted")})`} />
            <use href={`#${id("path-post")}`} fill="none" stroke="var(--border)" strokeWidth="1.5" markerEnd={`url(#${id("arr-muted")})`} />

            <use href={`#${id("path-get")}`} className="ehr-bus-get" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" markerEnd={`url(#${id("arr-accent")})`} />
            <use href={`#${id("path-res")}`} className="ehr-bus-res" fill="none" stroke="var(--warn)" strokeWidth="2" strokeLinecap="round" markerEnd={`url(#${id("arr-warn")})`} />
            <use href={`#${id("path-post")}`} className="ehr-bus-post" fill="none" stroke="var(--ok)" strokeWidth="2" strokeLinecap="round" markerEnd={`url(#${id("arr-ok")})`} />

            <g className="ehr-lbl-get">
              <rect x="374" y="182" width="128" height="20" rx="10" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />
              <text x="438" y="195.5" textAnchor="middle" className="mono" fontSize="9.5" fontWeight="600" fill="var(--accent)">GET /Observation</text>
            </g>

            <g className="ehr-lbl-res">
              <rect x="360" y="256" width="116" height="20" rx="10" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />
              <text x="418" y="269.5" textAnchor="middle" className="mono" fontSize="9.5" fontWeight="600" fill="var(--warn)">200 · Mg 1.3 (L)</text>
            </g>

            <g className="ehr-lbl-post">
              <rect x="348" y="331" width="140" height="20" rx="10" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />
              <text x="418" y="344.5" textAnchor="middle" className="mono" fontSize="9.5" fontWeight="600" fill="var(--ok)">POST /MedicationReq</text>
            </g>

            {/* Packet 1: GET */}
            <g className="ehr-packet">
              <circle r="7" fill="var(--accent)" opacity="0">
                <animateMotion dur="12s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.19;0.34;1" calcMode="spline" keySplines="0 0 1 1; 0.35 0 0.25 1; 0 0 1 1">
                  <mpath href={`#${id("path-get")}`} />
                </animateMotion>
                <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;0.2;0.2;0;0" keyTimes="0;0.18;0.21;0.32;0.35;1" />
              </circle>
              <circle r="3.6" fill="var(--accent)" stroke="var(--panel)" strokeWidth="1.2" opacity="0">
                <animateMotion dur="12s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.19;0.34;1" calcMode="spline" keySplines="0 0 1 1; 0.35 0 0.25 1; 0 0 1 1">
                  <mpath href={`#${id("path-get")}`} />
                </animateMotion>
                <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;0.18;0.20;0.33;0.35;1" />
              </circle>
            </g>

            {/* Packet 2: Lab Response */}
            <g className="ehr-packet">
              <circle r="7" fill="var(--warn)" opacity="0">
                <animateMotion dur="12s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.39;0.53;1" calcMode="spline" keySplines="0 0 1 1; 0.35 0 0.25 1; 0 0 1 1">
                  <mpath href={`#${id("path-res")}`} />
                </animateMotion>
                <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;0.2;0.2;0;0" keyTimes="0;0.38;0.41;0.51;0.54;1" />
              </circle>
              <circle r="3.6" fill="var(--warn)" stroke="var(--panel)" strokeWidth="1.2" opacity="0">
                <animateMotion dur="12s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.39;0.53;1" calcMode="spline" keySplines="0 0 1 1; 0.35 0 0.25 1; 0 0 1 1">
                  <mpath href={`#${id("path-res")}`} />
                </animateMotion>
                <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;0.38;0.40;0.52;0.54;1" />
              </circle>
            </g>

            {/* Packet 3: POST Order */}
            <g className="ehr-packet">
              <circle r="7" fill="var(--ok)" opacity="0">
                <animateMotion dur="12s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.65;0.78;1" calcMode="spline" keySplines="0 0 1 1; 0.35 0 0.25 1; 0 0 1 1">
                  <mpath href={`#${id("path-post")}`} />
                </animateMotion>
                <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;0.2;0.2;0;0" keyTimes="0;0.64;0.67;0.76;0.79;1" />
              </circle>
              <circle r="3.6" fill="var(--ok)" stroke="var(--panel)" strokeWidth="1.2" opacity="0">
                <animateMotion dur="12s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.65;0.78;1" calcMode="spline" keySplines="0 0 1 1; 0.35 0 0.25 1; 0 0 1 1">
                  <mpath href={`#${id("path-post")}`} />
                </animateMotion>
                <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;0.64;0.66;0.77;0.79;1" />
              </circle>
            </g>
          </g>

          {/* Right Column: Virtual EHR Workstation */}
          <g filter={`url(#${id("shadow")})`}>
            <rect x="514" y="74" width="414" height="318" rx="12" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />
            <path d="M 526 74.5 L 916 74.5 A 11.5 11.5 0 0 1 927.5 86 L 927.5 119 L 514.5 119 L 514.5 86 A 11.5 11.5 0 0 1 526 74.5 Z" fill="var(--panel-2)" />
            <line x1="514" y1="119" x2="928" y2="119" stroke="var(--border)" strokeWidth="1" />

            <circle cx="539" cy="97" r="13" fill="var(--fg)" />
            <text x="539" y="101" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--panel)">EM</text>

            <text x="560" y="94" fontSize="13" fontWeight="600" fill="var(--fg)">
              Marquez, Elena <tspan fontWeight="400" fill="var(--muted)">· 67y F</tspan>
            </text>
            <text x="560" y="109" className="mono" fontSize="9.8" fill="var(--muted)">
              MRN S9000001 · Inpatient · 2023-11-13 10:15
            </text>

            <rect x="842" y="86" width="72" height="22" rx="11" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />
            <text x="878" y="100" textAnchor="middle" fontSize="9.2" fontWeight="600" fill="var(--fg)">SYNTHETIC</text>

            {/* Recent Labs */}
            <text x="530" y="138" fontSize="10" fontWeight="600" letterSpacing="0.85" fill="var(--muted)">
              RECENT LABS · OBSERVATION
            </text>
            <text x="910" y="138" textAnchor="end" fontSize="9.5" fill="var(--subtle)">NBME reference</text>

            {/* K */}
            <g transform="translate(0, 148)">
              <text x="532" y="14" fontSize="11.5" fontWeight="500" fill="var(--fg)">Potassium</text>
              <text x="610" y="14" className="mono" fontSize="10" fill="var(--subtle)">K</text>
              <text x="778" y="14" textAnchor="end" className="tnum" fontSize="11.5" fontWeight="600" fill="var(--fg)">
                4.1 <tspan fontWeight="400" fontSize="10" fill="var(--muted)">mmol/L</tspan>
              </text>
              <rect x="822" y="8" width="88" height="4" rx="2" fill="var(--rule)" />
              <rect x="844" y="8" width="44" height="4" rx="2" fill="var(--ok)" opacity="0.35" />
              <circle cx="862" cy="10" r="3" fill="var(--fg)" />
            </g>

            {/* CR */}
            <g transform="translate(0, 175)">
              <text x="532" y="14" fontSize="11.5" fontWeight="500" fill="var(--fg)">Creatinine</text>
              <text x="610" y="14" className="mono" fontSize="10" fill="var(--subtle)">CR</text>
              <text x="778" y="14" textAnchor="end" className="tnum" fontSize="11.5" fontWeight="600" fill="var(--fg)">
                0.8 <tspan fontWeight="400" fontSize="10" fill="var(--muted)">mg/dL</tspan>
              </text>
              <rect x="822" y="8" width="88" height="4" rx="2" fill="var(--rule)" />
              <rect x="844" y="8" width="44" height="4" rx="2" fill="var(--ok)" opacity="0.35" />
              <circle cx="856" cy="10" r="3" fill="var(--fg)" />
            </g>

            {/* MG (queried & flagged low) */}
            <g transform="translate(0, 202)">
              <rect x="524" y="0" width="394" height="35" rx="7" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
              <g className="ehr-mg-scan">
                <rect x="524" y="0" width="394" height="35" rx="7" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="1.35" />
                <rect x="524" y="0" width="4" height="35" rx="2" fill="var(--warn)" />
              </g>
              <text x="536" y="21.5" fontSize="11.8" fontWeight="600" fill="var(--fg)">Magnesium</text>
              <text x="614" y="21.5" className="mono" fontSize="10" fontWeight="600" fill="var(--muted)">MG</text>
              <text x="646" y="21.5" fontSize="9.5" fill="var(--subtle)">05:10 (5h ago)</text>
              <text x="778" y="21.5" textAnchor="end" className="tnum" fontSize="11.8" fontWeight="700" fill="var(--warn)">
                1.3 <tspan fontWeight="500" fontSize="10">mg/dL</tspan>
              </text>
              <rect x="784" y="10" width="28" height="15" rx="4" fill="var(--warn)" />
              <text x="798" y="20.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--panel)">LOW</text>
              <rect x="822" y="15.5" width="88" height="4" rx="2" fill="var(--rule)" />
              <rect x="846" y="15.5" width="42" height="4" rx="2" fill="var(--ok)" opacity="0.35" />
              <circle cx="831" cy="17.5" r="3.5" fill="var(--warn)" stroke="var(--panel)" strokeWidth="1" />
            </g>

            <line x1="526" y1="250" x2="916" y2="250" stroke="var(--rule)" strokeWidth="1" />

            {/* Active Orders */}
            <text x="530" y="270" fontSize="10" fontWeight="600" letterSpacing="0.85" fill="var(--muted)">
              ACTIVE ORDERS · MEDICATIONREQUEST
            </text>

            {/* Baseline order */}
            <g transform="translate(526, 280)">
              <rect x="0" y="0" width="390" height="37" rx="7" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
              <text x="12" y="16.5" fontSize="11.5" fontWeight="500" fill="var(--fg)">Amlodipine 5 mg tablet</text>
              <text x="12" y="30" fontSize="9.8" fill="var(--muted)">Oral · Daily · active</text>
              <text x="378" y="22" textAnchor="end" fontSize="9.8" fill="var(--subtle)">Baseline</text>
            </g>

            {/* New Agent Order */}
            <g transform="translate(526, 327)">
              <g className="ehr-order-placeholder">
                <rect x="0" y="0" width="390" height="51" rx="8" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1.2" strokeDasharray="4 4" />
                <text x="195" y="29.5" textAnchor="middle" fontSize="11" fill="var(--subtle)">Awaiting agent MedicationRequest…</text>
              </g>

              <g className="ehr-order-card">
                <rect x="0" y="0" width="390" height="51" rx="8" fill="var(--ok-soft)" stroke="var(--ok)" strokeWidth="1.4" />
                <rect x="0" y="0" width="4.5" height="51" rx="2.25" fill="var(--ok)" />
                <text x="15" y="21.5" fontSize="12" fontWeight="600" fill="var(--fg)">Magnesium Sulfate 2 g</text>
                <text x="15" y="38" fontSize="10" fill="var(--muted)">Intravenous · infuse over 2 hours · status: active</text>
                <rect x="302" y="14.5" width="76" height="22" rx="11" fill="var(--ok)" />
                <text x="340" y="29" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--panel)">✓ Ordered</text>
              </g>
            </g>
          </g>

          {/* Footer Evaluation Bar */}
          <g transform="translate(32, 406)">
            <rect x="0" y="0" width="896" height="36" rx="9" fill="var(--panel-2)" stroke="var(--border)" strokeWidth="1" />
            <text x="14" y="22" fontSize="10" fontWeight="600" letterSpacing="0.85" fill="var(--muted)">EVALUATION</text>
            <line x1="102" y1="9" x2="102" y2="27" stroke="var(--border)" strokeWidth="1" />
            <text x="116" y="22" fontSize="11.2" fill="var(--fg)">
              Deterministic FHIR Grader <tspan fill="var(--subtle)">·</tspan> Verifies patient MRN, drug code, dose (2 g), route (IV) &amp; rate (2 h)
            </text>

            <g className="ehr-eval-pending" transform="translate(772, 7.5)">
              <rect x="0" y="0" width="112" height="21" rx="10.5" fill="var(--panel)" stroke="var(--border)" strokeWidth="1" />
              <text x="56" y="14.5" textAnchor="middle" fontSize="9.8" fontWeight="600" fill="var(--muted)">Evaluating…</text>
            </g>
            <g className="ehr-eval-pass" transform="translate(772, 7.5)">
              <rect x="0" y="0" width="112" height="21" rx="10.5" fill="var(--ok)" />
              <text x="56" y="14.5" textAnchor="middle" fontSize="9.8" fontWeight="600" fill="var(--panel)">✓ PASS · 2 steps</text>
            </g>
          </g>
        </svg>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-muted leading-relaxed">
        <span>
          Synthetic example (<code className="text-fg">S9000001</code>): agents query FHIR R4 records, apply clinical protocols, place orders, and are scored deterministically.
          <span className="block sm:hidden">Scroll sideways to view the full diagram.</span>
        </span>
        <button
          type="button"
          className="btn btn-sm shrink-0 motion-reduce:hidden"
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? "Play animation" : "Pause animation"}
        </button>
      </figcaption>
    </figure>
  );
}
