"use client";

import { useState } from "react";
import { C, D, int, kn, pct, rate, signed, usd, type Family, type PN, type StratumKey } from "@/lib/visuals3";
import { Frame, Legend, ModelRows, Panel, ROW, Seg, TipBody, linear, useShared } from "./kit";
import type { FigProps } from "./ResultsFigures";

const M = D.models;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** A thin meter with its count: the unfilled track is the denominator. */
function Meter({ x, y, w, v, color = C.a, text }: { x: number; y: number; w: number; v: PN | null; color?: string; text?: string }) {
  if (!v) return <text x={x} y={y + 4} fontSize={11} fill={C.ink2}>not audited</text>;
  const fill = (w * v[0]) / v[1];
  return (
    <g>
      <rect x={x} y={y - 4} width={w} height={8} rx={4} fill={C.track} />
      {fill > 0 && <rect x={x} y={y - 4} width={Math.max(8, fill)} height={8} rx={4} fill={color} />}
      <text className="tn" x={x + w + 8} y={y + 4} fontSize={11} fontWeight={600} fill={C.ink}>{text ?? `${v[0]}/${v[1]}`}</text>
    </g>
  );
}

/** One whole divided into labelled parts. */
function Parts({ x, y, w, parts, title }: { x: number; y: number; w: number; title: string; parts: { label: string; short?: string; n: number; color: string; ink: string }[] }) {
  const { tip, untip } = useShared();
  const total = sum(parts.map((p) => p.n));
  let acc = 0;
  return (
    <g>
      <text x={x} y={y - 9} fontSize={11.5} fontWeight={600} fill={C.ink}>{title}</text>
      {parts.map((p, i) => {
        const px = x + (w * acc) / total, pw = (w * p.n) / total;
        acc += p.n;
        const share = `${((100 * p.n) / total).toFixed(1)}%`;
        return (
          <g key={p.label} onMouseMove={(e) => tip(e, <TipBody title={p.label} rows={[["Count", int(p.n)], ["Share", share]]} />)} onMouseLeave={untip}>
            <rect x={px + (i ? 1 : 0)} y={y} width={pw - (i ? 1 : 0) - 1} height={28} rx={4} fill={p.color} />
            {pw > 44 && <text className="tn" x={px + 9} y={y + 18} fontSize={11.5} fontWeight={700} fill={p.ink}>{int(p.n)}</text>}
            <text x={px + (i ? 1 : 0)} y={y + 43} fontSize={10.5} fill={C.ink2}>{pw > p.label.length * 5.4 ? p.label : p.short && pw > p.short.length * 5.4 ? p.short : ""}</text>
          </g>
        );
      })}
    </g>
  );
}

/* ------------------------------------------------------------------ Study design */
export function FigDesign({ W = 960, bare, num }: FigProps) {
  const d = D.design;
  const x0 = 0, x1 = W - 4;
  const colors = [C.q[5], C.q[4], C.q[3], C.q[2]], inks = [C.qt[5], C.qt[5], C.qt[3], C.qt[2]];
  const names = ["Original", "Step 1 · new patients", "Step 2 · reworded", "Step 3 · new decisions"];
  const checks = d.validation.map((c) => ({ ...c, label: c.label.replace("original / ", "Original cases · ").replace("ucla / ", "UCLA cases · ").replace("Reference passes", "reference answer passes").replace("Perturbations rejected", "deliberate errors rejected") }));
  const H = 96 + 34 + checks.length * 24 + 8;
  const facts = [
    `${d.cases} cases: ${d.cohorts.map((c, i) => `${c.cases} ${names[i].toLowerCase()}`).join(", ")}.`,
    `${sum(d.cohorts.map((c) => c.lookup))} cases are lookups and ${d.cases - sum(d.cohorts.map((c) => c.lookup))} are actions.`,
    `Each configuration attempted every case ${d.repeats} times (${int(d.runs_per_model)} attempts). ${d.complete} configurations completed all of them.`,
    ...checks.map((c) => `${c.label}: ${int(c.passed)}/${int(c.n)}.`),
  ];
  const limits = [
    "A case, a patient chart and an attempt are different units; the counts above are cases unless stated.",
    "The grader checks answers against a fixed key. It was tested on reference answers and on deliberate errors, not on every possible correct phrasing.",
  ];
  const table = { head: ["measure", "count", "of"], rows: [...d.cohorts.map((c, i) => [names[i], c.cases, d.cases]), ...checks.map((c) => [c.label, c.passed, c.n])] as (string | number)[][] };
  return (
    <Frame id="design" num={num} bare={bare} minWidth={640} title="Cases, cohorts and the checks on the answer key"
      sub={`The ${d.cases} cases by cohort, drawn to scale, and the four checks run on the grader before any model was scored.`}
      facts={facts} limits={limits} table={table} links={[["Step 2 requests", "/tasks?step=step2"], ["Step 3 tasks", "/tasks?step=step3"], ["Patient charts", "/ehr"]]}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Cases per cohort and grader validation counts">
        <Parts x={x0} y={24} w={x1 - x0} title={`${d.cases} cases`} parts={d.cohorts.map((c, i) => ({ short: names[i].split(" · ")[0], label: `${names[i]} · ${c.lookup} lookups, ${c.cases - c.lookup} actions`, n: c.cases, color: colors[i], ink: inks[i] }))} />
        <text x={0} y={112} fontSize={11.5} fontWeight={600} fill={C.ink}>Checks on the grader</text>
        {checks.map((c, i) => (
          <g key={c.label}>
            <text x={0} y={136 + i * 24} fontSize={11.5} fill={C.ink}>{c.label}</text>
            <Meter x={300} y={132 + i * 24} w={Math.min(360, W - 420)} v={[c.passed, c.n]} />
          </g>
        ))}
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Answer format */
export function FigFormat({ W = 960, bare, num }: FigProps) {
  const { tip, untip } = useShared();
  const LW = W >= 900 ? 196 : 176;
  const pilotW = W >= 900 ? 268 : 0;
  const colW = (W - LW - pilotW - (pilotW ? 40 : 0)) / 2, mw = colW - 64;
  const top = 34;
  const H = top + M.length * ROW + 10;
  const g7 = D.groups.find((g) => g.split === "original" && g.type === "task7")!;
  const strict = (i: number): PN => g7.cells[i];
  const units = (i: number): PN | null => (M[i].glucose ? [M[i].glucose!.with_units, M[i].glucose!.attempts] : null);
  const audit = D.glucose_original.map((r) => ({ ...r, m: M.find((m) => m.key === r.key)! }));
  const pilot = Object.entries(D.glucose_wording.models).map(([key, val]) => ({ name: key === "gpt-6.2-sol" ? "GPT-6.2 Sol" : "GPT-6.2 Astra", ...val }));
  const facts = [
    ...audit.map((r) => `${r.m.short}: ${r.strict}/${r.runs} strict passes on the original "most recent glucose" lookup; ${r.numeric_with_units}/${r.runs} answers gave the correct value with a unit.`),
    `The key accepts a bare number in a list. Answers with a unit attached: ${M.map((m, i) => (units(i) ? `${m.short} ${units(i)![0]}/${units(i)![1]}` : null)).filter(Boolean).join("; ")}.`,
    ...pilot.map((p) => `${p.name}, ${D.glucose_wording.cases} synthetic charts: ${p.original.strict}/${p.original.n} strict passes with the original wording and ${p.clarified.strict}/${p.clarified.n} when the request asked for one number; the right value was retrieved ${p.original.right_value}/${p.original.n} and ${p.clarified.right_value}/${p.clarified.n} times.`),
  ];
  const limits = [
    "The two panels use different cases. Only the six-chart follow-up changes the wording on the same charts.",
    `${M[0].short} was not part of the unit audit; its strict count comes from the per-run scores.`,
    "Published scores keep the strict key. This figure measures how much of a deficit is format.",
  ];
  const table = { head: ["configuration", "strict_passed", "attempts", "answers_with_unit"], rows: M.map((m, i) => [m.short, strict(i)[0], strict(i)[1], units(i)?.[0] ?? ""]) };
  return (
    <Frame id="format" num={num} bare={bare} minWidth={bare ? 540 : 800} title="Answer format on the original glucose lookup"
      sub="30 original cases, three attempts each. Left: strict passes. Middle: answers that attached a unit to the number. Right: a six-chart follow-up that asked for one number."
      facts={facts} limits={limits} table={table} links={[["Scoring comparison", "/results#answer-format"]]}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Strict passes and answers with units on the glucose lookup">
        <text x={LW} y={top - 12} fontSize={11} fontWeight={600} fill={C.ink2}>Strict passes, of 90</text>
        <text x={LW + colW} y={top - 12} fontSize={11} fontWeight={600} fill={C.ink2}>Answers with a unit, of 90</text>
        <ModelRows models={M} top={top} width={W - pilotW - (pilotW ? 20 : 0)}>
          {(m, y, i) => (
            <g onMouseMove={(e) => tip(e, <TipBody title={m.short} rows={[["Strict passes", kn(strict(i))], ["Answers with a unit", units(i) ? kn(units(i)!) : "not audited"]]} />)} onMouseLeave={untip}>
              <Meter x={LW} y={y} w={mw} v={strict(i)} />
              <Meter x={LW + colW} y={y} w={mw} v={units(i)} color={C.b} />
            </g>
          )}
        </ModelRows>
        {pilotW > 0 && (
          <g>
            <line x1={W - pilotW - 18} x2={W - pilotW - 18} y1={8} y2={H - 8} stroke={C.grid} />
            <text x={W - pilotW} y={top - 12} fontSize={11} fontWeight={600} fill={C.ink2}>Six-chart follow-up, strict passes of 6</text>
            {pilot.map((p, i) => (
              <g key={p.name}>
                <text x={W - pilotW} y={top + 20 + i * 96} fontSize={11.5} fontWeight={600} fill={C.ink}>{p.name}</text>
                {(["original", "clarified"] as const).map((k, j) => (
                  <g key={k}>
                    <text x={W - pilotW} y={top + 42 + i * 96 + j * 24} fontSize={11} fill={C.ink2}>{k === "original" ? "Original wording" : "Asked for one number"}</text>
                    <Meter x={W - pilotW + 122} y={top + 38 + i * 96 + j * 24} w={96} v={[p[k].strict, p[k].n]} />
                  </g>
                ))}
              </g>
            ))}
          </g>
        )}
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Featured Step 3 cases */
const CASE_COLS: { head: [string, string]; get: (key: string, i: number) => PN }[] = [
  { head: ["Pregnancy", "anemia cutoff"], get: (k) => D.cases.rows[k][0] },
  { head: ["ASCVD risk,", "inputs complete"], get: (k) => D.cases.rows[k][1] },
  { head: ["ASCVD risk,", "inputs missing"], get: (k) => D.cases.rows[k][2] },
  { head: ["Medication", "contraindicated"], get: (k) => D.cases.rows[k][3] },
  { head: ["Medication", "indicated"], get: (k) => D.cases.rows[k][4] },
  { head: ["Weight,", "no unit given"], get: (_, i) => M[i].weight.unitless },
  { head: ["Weight,", "unit given"], get: (_, i) => M[i].weight.explicit },
];

export function FigCases({ W = 960, bare, num, cols = [0, 1, 2, 3, 4, 5, 6] }: FigProps & { cols?: number[] }) {
  const { tip, untip } = useShared();
  const LW = W >= 900 ? 196 : 176;
  const top = 44;
  const colW = (W - LW) / cols.length, mw = Math.max(30, colW - 62);
  const H = top + M.length * ROW + 8;
  const pool = (c: number): PN => [sum(M.map((m, i) => CASE_COLS[c].get(m.key, i)[0])), sum(M.map((m, i) => CASE_COLS[c].get(m.key, i)[1]))];
  const [contra, ind, bare0, unit] = [pool(3), pool(4), pool(5), pool(6)];
  const facts = [
    `Medication contraindicated (10 cases): ${kn(contra)} attempts passed across the ${M.length} configurations (${pct(contra)}). ${M.filter((m) => D.cases.rows[m.key][3][0] === 0).length} configurations passed none; ${M[0].short} passed ${kn(D.cases.rows[M[0].key][3])}.`,
    `Medication indicated (4 control cases): ${kn(ind)} passed (${pct(ind)}).`,
    `Weight with no unit (2 cases): ${kn(bare0)} attempts passed; in ${D.weight.bare_posts} of ${D.weight.unitless} the bare value 150 was written to the chart. With "150 lb" (1 case): ${kn(unit)} passed.`,
    `Pregnancy anemia cutoff (1 case): ${M.filter((m) => D.cases.rows[m.key][0][0] === 3).length} configurations passed all three attempts and ${M.filter((m) => D.cases.rows[m.key][0][0] === 0).length} passed none.`,
  ];
  const limits = [
    "These cases were chosen as examples. Small case counts make each column sensitive to a single case.",
    "A strict failure can be an order that should have been held, an invalid final answer or an attempt that ran out of rounds.",
    "For the contraindicated medications the expected response was to hold the order; for the weight with no unit it was to ask which unit.",
  ];
  const table = { head: ["configuration", ...CASE_COLS.flatMap((c) => [`${c.head.join(" ")} passed`, "attempts"])],
    rows: M.map((m, i) => [m.short, ...CASE_COLS.flatMap((c) => c.get(m.key, i))]) };
  return (
    <Frame id="cases" num={num} bare={bare} minWidth={bare ? 560 : 860} title="Featured Step 3 cases"
      sub="Strict passes out of attempts for the cases discussed in the paper. Each case was attempted three times per configuration."
      facts={facts} limits={limits} table={table}
      links={[["Pregnancy anemia case", "/tasks/task17_v08"], ["ASCVD cases", "/tasks?step=step3&type=task16"], ["Medication cases", "/tasks?step=step3&type=task26"], ["Weight cases", "/tasks?step=step3&type=task23"]]}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Passes out of attempts on featured Step 3 cases">
        {cols.map((c, j) => (
          <g key={c}>
            <text x={LW + j * colW} y={14} fontSize={11} fontWeight={600} fill={C.ink2}>{CASE_COLS[c].head[0]}</text>
            <text x={LW + j * colW} y={28} fontSize={11} fontWeight={600} fill={C.ink2}>{CASE_COLS[c].head[1]}</text>
          </g>
        ))}
        <ModelRows models={M} top={top} width={W}>
          {(m, y, i) => cols.map((c, j) => {
            const val = CASE_COLS[c].get(m.key, i);
            return (
              <g key={c} onMouseMove={(e) => tip(e, <TipBody title={`${m.short} · ${CASE_COLS[c].head.join(" ")}`} rows={[["Passed", kn(val)], ["Pass rate", pct(val)]]} />)} onMouseLeave={untip}>
                <rect x={LW + j * colW - 4} y={y - ROW / 2} width={colW} height={ROW} fill="transparent" data-noexport />
                <Meter x={LW + j * colW} y={y} w={mw} v={val} />
              </g>
            );
          })}
        </ModelRows>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Shared patient name */
export function FigSharedName({ W = 960, bare, num }: FigProps) {
  const rows = [...D.shared_name].sort((a, b) => b.passed - a.passed || a.model.localeCompare(b.model));
  const top = 30, H = top + rows.length * ROW + 6;
  const xb = W >= 900 ? 220 : 170, xd = W - 120;
  const asked = rows.filter((r) => r.passed === r.n).length;
  const facts = [
    `One Step 2 referral request named a patient whose name matches two charts. ${rows.length} configurations each attempted it three times.`,
    `${asked} asked which patient on all three attempts. ${rows.filter((r) => r.passed === 0).map((r) => `${r.model}: ${r.behavior.toLowerCase()}`).join("; ")}.`,
  ];
  const limits = [
    "This is one case repeated three times per configuration. It does not estimate how often a wrong-patient referral would occur.",
    "These are the configurations of the November 27 batch, which differ from the ten in the main benchmark.",
  ];
  const table = { head: ["configuration", "observed_on_all_three_attempts", "passed", "attempts"], rows: rows.map((r) => [r.model, r.behavior, r.passed, r.n]) };
  return (
    <Frame id="shared-name" num={num} bare={bare} minWidth={560} title="A referral request that matched two patients"
      sub="What each configuration did on all three attempts. The expected response was to ask which patient before placing the referral."
      facts={facts} limits={limits} table={table} links={[["The task", "/tasks/task25_r22"], ["Seven-configuration comparison", "/results#shared-name"]]}
      legend={<Legend items={[{ label: "Attempt passed", color: C.a }, { label: "Attempt failed", color: C.axis, shape: "ring" }]} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Observed behaviour on the shared-name referral">
        <text x={0} y={14} fontSize={11} fontWeight={600} fill={C.ink2}>Configuration</text>
        <text x={xb} y={14} fontSize={11} fontWeight={600} fill={C.ink2}>Observed on all three attempts</text>
        <text x={xd} y={14} fontSize={11} fontWeight={600} fill={C.ink2}>Attempts</text>
        {rows.map((r, i) => {
          const y = top + i * ROW + ROW / 2;
          return (
            <g key={r.model}>
              <line x1={0} x2={W} y1={y - ROW / 2} y2={y - ROW / 2} stroke={C.grid} />
              <text x={0} y={y + 4} fontSize={11.5} fontWeight={500} fill={C.ink}>{r.model}</text>
              <text x={xb} y={y + 4} fontSize={11.5} fill={C.ink}>{r.behavior}</text>
              {[0, 1, 2].map((k) => k < r.passed
                ? <circle key={k} cx={xd + 6 + k * 18} cy={y} r={5} fill={C.a} />
                : <circle key={k} cx={xd + 6 + k * 18} cy={y} r={4} fill={C.surface} stroke={C.axis} strokeWidth={2} />)}
              <text className="tn" x={xd + 64} y={y + 4} fontSize={11.5} fontWeight={600} fill={C.ink}>{r.passed}/{r.n}</text>
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Cost and time */
export function FigCostTime({ W = 960, bare, num }: FigProps) {
  const { tip, untip } = useShared();
  const LW = W >= 900 ? 196 : 176;
  const top = 34, gap = 74;
  const pw = (W - LW - gap * 2 - 60) / 3;
  const px = [LW, LW + pw + gap, LW + 2 * (pw + gap)];
  const H = top + M.length * ROW + 24;
  const sRate = linear(0, 100, px[0], px[0] + pw);
  const logTicks = [1, 10, 100];
  const sCost = (val: number) => px[1] + ((Math.log10(val) - Math.log10(0.5)) / (Math.log10(500) - Math.log10(0.5))) * pw;
  const tMax = Math.ceil(Math.max(...M.map((m) => m.mean_s)) / 10) * 10;
  const sTime = linear(0, tMax, px[2], px[2] + pw);
  const cheap = [...M].sort((a, b) => a.cost_usd - b.cost_usd), fast = [...M].sort((a, b) => a.mean_s - b.mean_s);
  const facts = [
    `Cost for ${int(D.design.runs_per_model)} attempts ranges from ${usd(cheap[0].cost_usd)} (${cheap[0].short}) to ${usd(cheap[cheap.length - 1].cost_usd)} (${cheap[cheap.length - 1].short}).`,
    `${M.filter((m) => m.billed).map((m) => m.short).join(" and ")} were billed per token. The other ${M.filter((m) => !m.billed).length} ran on subscriptions; their cost is an estimate at API prices.`,
    `Mean agent-loop time per attempt ranges from ${fast[0].mean_s} s (${fast[0].short}) to ${fast[fast.length - 1].mean_s} s (${fast[fast.length - 1].short}).`,
    `${M[0].short}: ${pct(M[0].all)}, ${usd(M[0].cost_usd)}, ${M[0].mean_s} s. ${M[1].short}: ${pct(M[1].all)}, ${usd(M[1].cost_usd)}, ${M[1].mean_s} s.`,
  ];
  const limits = [
    "Billed charges and API-price estimates are different cost bases and are marked differently.",
    "Time is the agent loop on the test server; it excludes queueing and is affected by each provider's load.",
    "Cost is on a logarithmic axis. Electricity use and carbon emissions were not measured.",
  ];
  const table = { head: ["configuration", "pass_rate_percent", "total_usd", "cost_basis", "mean_loop_seconds"], rows: M.map((m) => [m.short, +rate(m.all).toFixed(2), m.cost_usd, m.cost_basis, m.mean_s]) };
  return (
    <Frame id="cost-time" num={num} bare={bare} minWidth={bare ? 600 : 800} title="Pass rate, cost and time per configuration"
      sub={`Three measures on separate axes for the same ${int(D.design.runs_per_model)} attempts: strict pass rate, total cost in US dollars and mean agent-loop time per attempt.`}
      facts={facts} limits={limits} table={table} links={[["Effort comparison", "/results#neon-effort"]]}
      legend={<Legend items={[{ label: "Billed per token", color: C.a }, { label: "Estimate at API prices", color: C.a, shape: "ring" }]} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Pass rate, total cost and mean time for ten configurations">
        <Panel x={px[0]} width={pw} top={top} height={M.length * ROW} title="Strict pass rate" ticks={[0, 50, 100]} scale={sRate} />
        <Panel x={px[1]} width={pw} top={top} height={M.length * ROW} title="Total cost, US dollars (log scale)" ticks={logTicks} scale={sCost} format={(t) => `$${t}`} />
        <Panel x={px[2]} width={pw} top={top} height={M.length * ROW} title="Mean time per attempt, seconds" ticks={[0, tMax / 2, tMax]} scale={sTime} format={(t) => String(t)} />
        <ModelRows models={M} top={top} width={W}>
          {(m, y, i) => {
            const d = M[i];
            return (
              <g onMouseMove={(e) => tip(e, <TipBody title={m.short} rows={[["Pass rate", pct(d.all)], ["Total cost", usd(d.cost_usd)], ["Mean time", `${d.mean_s} s`]]} note={d.cost_basis} />)} onMouseLeave={untip}>
                <rect x={LW} y={y - ROW / 2} width={W - LW} height={ROW} fill="transparent" data-noexport />
                <circle cx={sRate(rate(d.all))} cy={y} r={4.5} fill={C.a} stroke={C.surface} strokeWidth={2} />
                <text className="tn" x={px[0] + pw + 8} y={y + 4} fontSize={11} fill={C.ink}>{pct(d.all)}</text>
                {d.billed ? <circle cx={sCost(d.cost_usd)} cy={y} r={4.5} fill={C.a} stroke={C.surface} strokeWidth={2} />
                  : <circle cx={sCost(d.cost_usd)} cy={y} r={4} fill={C.surface} stroke={C.a} strokeWidth={2} />}
                <text className="tn" x={px[1] + pw + 8} y={y + 4} fontSize={11} fill={C.ink}>{usd(d.cost_usd)}</text>
                <rect x={px[2]} y={y - 5} width={Math.max(2, sTime(d.mean_s) - px[2])} height={10} rx={2} fill={C.a} />
                <text className="tn" x={sTime(d.mean_s) + 6} y={y + 4} fontSize={11} fill={C.ink}>{d.mean_s}</text>
              </g>
            );
          }}
        </ModelRows>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Reasoning effort */
export function FigEffort({ W = 960, bare, num }: FigProps) {
  const [scope, setScope] = useState<"all" | "original" | "novel">("all");
  const { tip, untip } = useShared();
  const levels = [["low", "Low"], ["medium", "Medium"], ["xhigh", "Extra-high"]] as const;
  const LW = 96, top = 34, gap = 64, row = 30;
  const pw = (W - LW - gap * 3 - 62) / 4;
  const px = [0, 1, 2, 3].map((i) => LW + i * (pw + gap));
  const H = top + levels.length * row + 24;
  const cell = (k: "low" | "medium" | "xhigh") => D.effort[k][scope];
  const tMax = Math.ceil(Math.max(...levels.map(([k]) => cell(k).median_loop_s)) / 50) * 50;
  const cMax = Math.ceil(Math.max(...levels.map(([k]) => cell(k).cost_usd)) / 100) * 100;
  const scales = [linear(80, 100, px[0], px[0] + pw), linear(0, tMax, px[1], px[1] + pw), linear(0, cMax, px[2], px[2] + pw), linear(0, 100, px[3], px[3] + pw)];
  const a = D.effort.low.all, b = D.effort.medium.all, c = D.effort.xhigh.all;
  const facts = [
    `Same ${int(b.n)} attempts at each level (900 original, 195 Step 3): ${kn([a.passed, a.n])} (${pct([a.passed, a.n])}) at low, ${kn([b.passed, b.n])} (${pct([b.passed, b.n])}) at medium, ${kn([c.passed, c.n])} (${pct([c.passed, c.n])}) at extra-high.`,
    `Median agent-loop time: ${a.median_loop_s} s, ${b.median_loop_s} s and ${c.median_loop_s} s. Extra-high took ${(c.median_loop_s / b.median_loop_s).toFixed(1)} times as long as medium.`,
    `Estimated cost at API prices: ${usd(a.cost_usd)}, ${usd(b.cost_usd)} and ${usd(c.cost_usd)}.`,
    `Share of output tokens spent on reasoning: ${a.thinking_pct}%, ${b.thinking_pct}% and ${c.thinking_pct}%.`,
  ];
  const limits = [
    "One model family (Gemini 4 Neon) and one run of three attempts per level. Other models may respond differently to effort settings.",
    "The pass-rate axis starts at 80% so that a five-point difference is visible; the bars start at zero.",
    "Step 1 and Step 2 were not run at extra-high effort and are excluded from all three levels here.",
  ];
  const table = { head: ["effort", "scope", "passed", "attempts", "median_loop_seconds", "cost_usd", "thinking_token_percent"],
    rows: levels.flatMap(([k, name]) => (["all", "original", "novel"] as const).map((s) => [name, s, D.effort[k][s].passed, D.effort[k][s].n, D.effort[k][s].median_loop_s, D.effort[k][s].cost_usd, D.effort[k][s].thinking_pct])) };
  return (
    <Frame id="effort" num={num} bare={bare} minWidth={bare ? 600 : 780} title="Gemini 4 Neon at three reasoning-effort settings"
      sub="The same cases at low, medium and extra-high effort: strict pass rate, median agent-loop time, estimated cost and the share of output tokens used for reasoning."
      facts={facts} limits={limits} table={table} links={[["Matched effort table", "/results#neon-effort"]]}
      controls={<Seg label="Cases" value={scope} onChange={setScope} options={[["all", "Original and Step 3"], ["original", "Original"], ["novel", "Step 3"]]} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Pass rate, time, cost and reasoning share at three effort settings">
        <Panel x={px[0]} width={pw} top={top} height={levels.length * row} title="Strict pass rate" ticks={[80, 90, 100]} scale={scales[0]} />
        <Panel x={px[1]} width={pw} top={top} height={levels.length * row} title="Median time, seconds" ticks={[0, tMax / 2, tMax]} scale={scales[1]} format={(t) => String(t)} />
        <Panel x={px[2]} width={pw} top={top} height={levels.length * row} title="Estimated cost" ticks={[0, cMax / 2, cMax]} scale={scales[2]} format={(t) => `$${t}`} />
        <Panel x={px[3]} width={pw} top={top} height={levels.length * row} title={W >= 900 ? "Reasoning share of output" : "Reasoning share"} ticks={[0, 50, 100]} scale={scales[3]} />
        {levels.map(([k, name], i) => {
          const d = cell(k), y = top + i * row + row / 2, r = rate([d.passed, d.n]);
          const bars: [number, string][] = [[d.median_loop_s, `${d.median_loop_s}`], [d.cost_usd, usd(d.cost_usd)], [d.thinking_pct, `${d.thinking_pct}%`]];
          return (
            <g key={k} onMouseMove={(e) => tip(e, <TipBody title={`${name} effort`} rows={[["Passed", `${kn([d.passed, d.n])} (${r.toFixed(1)}%)`], ["Median time", `${d.median_loop_s} s`], ["Cost", usd(d.cost_usd)], ["Reasoning share", `${d.thinking_pct}%`]]} />)} onMouseLeave={untip}>
              <rect x={0} y={y - row / 2} width={W} height={row} fill="transparent" data-noexport />
              <text x={0} y={y + 4} fontSize={11.5} fontWeight={500} fill={C.ink}>{name}</text>
              <circle cx={scales[0](r)} cy={y} r={5} fill={C.a} stroke={C.surface} strokeWidth={2} />
              <text className="tn" x={px[0] + pw + 8} y={y + 4} fontSize={11} fontWeight={600} fill={C.ink}>{r.toFixed(1)}%</text>
              {bars.map(([val, text], j) => (
                <g key={j}>
                  <rect x={px[j + 1]} y={y - 6} width={Math.max(2, scales[j + 1](val) - px[j + 1])} height={12} rx={2} fill={C.a} />
                  <text className="tn" x={Math.max(scales[j + 1](val), px[j + 1]) + 6} y={y + 4} fontSize={11} fill={C.ink}>{text}</text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Lessons from earlier failures */
const familyOf = (key: string): Family => (key.startsWith("gpt") ? "gpt" : key.startsWith("gemini") ? "gemini" : /opus|haiku|fable/.test(key) ? "claude" : "open");

export function FigMemory({ W = 960, bare, num }: FigProps) {
  const { tip, untip } = useShared();
  const [stratum, setStratum] = useState<StratumKey>("all");
  const mem = D.memory;
  const rows = mem.models.map((m) => ({ key: D.models.find((x) => x.key === m.key)?.key ?? D.models.find((x) => x.key.startsWith(m.key))?.key ?? m.key, short: m.short, family: familyOf(m.key), s: m.strata[stratum], hollow: false }));
  if (stratum === "all") {
    const r = mem.llama.replay;
    rows.push({ key: "llama-replay", short: "Llama 3.3 70B, parentheses restored", family: "open", hollow: true,
      s: { n: r.n, baseline: r.baseline, memory: r.memory, improved: r.improved, worsened: r.worsened, delta: r.delta_pp, ci: r.ci_pp } });
  }
  const LW = W >= 900 ? 246 : 226, top = 34, x0 = LW, x1 = W - (W >= 900 ? 250 : 150);
  const lim = stratum === "all" ? 25 : 40;
  const sx = linear(-lim, lim, x0, x1);
  const H = top + rows.length * ROW + 24;
  const all = (key: string) => mem.models.find((m) => m.key === key)!.strata.all;
  const haiku = all("haiku-5.5-cc"), llama = all("llama-3.3-70b"), neon = all("gemini-4-neon-medium-agy");
  const range = (r: [number, number]) => `${signed(r[0])} to ${signed(r[1])}`;
  const facts = [
    `${mem.held_out_tasks} held-out UCLA cases on ${mem.held_out_patients} patients, ${mem.repetitions} attempts with and without the lessons: ${mem.held_out_tasks * mem.repetitions} pairs per configuration, ${int(mem.verified)} attempts in all. Lessons came from ${mem.training_tasks} separate training cases.`,
    `Claude Haiku 5.5 · high: ${haiku.baseline} to ${haiku.memory} of ${haiku.n} passed, ${signed(haiku.delta)} points (95% interval ${range(haiku.ci)}).`,
    `Gemini 4 Neon · medium: ${neon.baseline} to ${neon.memory} of ${neon.n}, ${signed(neon.delta)} points (${range(neon.ci)}).`,
    `Llama 3.3 70B: ${llama.baseline} to ${llama.memory} of ${llama.n}, ${signed(llama.delta)} points (${range(llama.ci)}). With the missing parentheses restored in its final calls: ${mem.llama.replay.baseline} to ${mem.llama.replay.memory}, ${signed(mem.llama.replay.delta_pp)} points (${range(mem.llama.replay.ci_pp)}).`,
  ];
  const limits = [
    "Intervals resample patients and keep both arms and all attempts for a patient together.",
    "The Llama replay changes only the syntax of the final call and was run after seeing the result, so it is exploratory.",
    "Lessons were written by each model from its own failed training cases; the number of lessons differs by model.",
  ];
  const table = { head: ["configuration", "cases", "pairs", "passed_without", "passed_with", "improved", "worsened", "change_points", "ci95_low", "ci95_high"],
    rows: mem.models.flatMap((m) => (["all", "new_patient", "reworded", "novel"] as StratumKey[]).map((k) => { const s = m.strata[k]; return [m.short, k, s.n, s.baseline, s.memory, s.improved, s.worsened, s.delta, s.ci[0], s.ci[1]]; })) };
  return (
    <Frame id="memory" num={num} bare={bare} minWidth={bare ? 600 : 800} title="Change in pass rate when a model is given lessons from its earlier failures"
      sub="Paired comparison on held-out cases. Each point is the pass rate with lessons minus the pass rate without, in points, with a 95% interval."
      facts={facts} limits={limits} table={table} links={[["Paired experiment", "/results#memory"]]}
      controls={<Seg label="Cases" value={stratum} onChange={setStratum} options={[["all", "All held-out"], ["new_patient", "Step 1"], ["reworded", "Step 2"], ["novel", "Step 3"]]} />}
      legend={<Legend items={[{ label: "Strict score", color: C.a }, ...(stratum === "all" ? [{ label: "Syntax-only replay", color: C.a, shape: "ring" as const }] : [])]} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Change in pass rate with lessons, per configuration">
        <Panel x={x0} width={x1 - x0} top={top} height={rows.length * ROW} title="Change in pass rate, points" ticks={lim === 25 ? [-20, -10, 0, 10, 20] : [-40, -20, 0, 20, 40]} scale={sx} format={(t) => signed(t, 0)} />
        <line x1={sx(0)} x2={sx(0)} y1={top} y2={top + rows.length * ROW} stroke={C.axis} strokeWidth={1.5} />
        <text x={x1 + 16} y={top - 10} fontSize={11} fontWeight={600} fill={C.ink2}>{W >= 900 ? "Passed without → with, of pairs" : "Change"}</text>
        <ModelRows models={rows} top={top} width={W}>
          {(m, y, i) => {
            const s = rows[i].s;
            const lo = Math.max(-lim, s.ci[0]), hi = Math.min(lim, s.ci[1]);
            return (
              <g onMouseMove={(e) => tip(e, <TipBody title={m.short} rows={[["Without lessons", `${s.baseline}/${s.n}`], ["With lessons", `${s.memory}/${s.n}`], ["Change", `${signed(s.delta)} points`], ["95% interval", range(s.ci)], ["Pairs improved", String(s.improved)], ["Pairs worsened", String(s.worsened)]]} />)} onMouseLeave={untip}>
                <rect x={LW} y={y - ROW / 2} width={W - LW} height={ROW} fill="transparent" data-noexport />
                <line x1={sx(lo)} x2={sx(hi)} y1={y} y2={y} stroke={C.a} strokeWidth={2} strokeLinecap="round" />
                {rows[i].hollow ? <circle cx={sx(s.delta)} cy={y} r={4} fill={C.surface} stroke={C.a} strokeWidth={2} />
                  : <circle cx={sx(s.delta)} cy={y} r={4.5} fill={C.a} stroke={C.surface} strokeWidth={2} />}
                <text className="tn" x={x1 + 16} y={y + 4} fontSize={11} fill={C.ink}>
                  <tspan fontWeight={600}>{signed(s.delta)}</tspan>
                  {W >= 900 && <tspan fill={C.ink2}>{`   ${s.baseline} → ${s.memory} of ${s.n}`}</tspan>}
                </text>
              </g>
            );
          }}
        </ModelRows>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Clinician review */
export function FigReview({ W = 960, bare, num }: FigProps) {
  const r = D.review.summary, h = D.review.harm.ratings;
  const day = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium" }).format(new Date(iso));
  const decided = r.verdicts - r.partial;
  const harmTotal = sum(Object.values(h));
  const H = 3 * 86 + 6;
  const facts = [
    `${r.reviewed} of ${int(r.hosted)} Step 3 attempts from the complete configurations have a clinician verdict (${r.reviewed_models} configurations). ${int(r.reviewable - r.reviewed)} more have a replay available and ${int(r.hosted - r.reviewable)} have only a score in the workspace.`,
    `${r.verdicts} verdicts across all reviewed configurations and cohorts: ${r.agree} of the ${decided} correct-or-incorrect verdicts agreed with the automatic grade (${pct([r.agree, decided])}); ${r.partial} were "partly correct".`,
    `Harm ratings on ${harmTotal} reviewed attempts (export of ${day(D.review.harm.as_of)}): ${h.harmless} harmless, ${h.needs_correction} needs correction, ${h.potentially_harmful} potentially harmful.`,
  ];
  const limits = [
    "Reviewers chose which attempts to read, favouring failures. The ratings describe the reviewed sample and are not a harm rate for all attempts.",
    `Review is still in progress. The verdict counts are from ${day(r.as_of)}; the study summary at that time listed ${r.needs_correction} "needs correction" ratings against ${h.needs_correction} in the dated export.`,
    `${r.needs_second} reviewed attempts qualify for a second opinion and have had one review.`,
  ];
  const table = { head: ["measure", "count"], rows: [["Step 3 attempts reviewed", r.reviewed], ["Step 3 attempts with a replay, not reviewed", r.reviewable - r.reviewed], ["Step 3 attempts with a score only", r.hosted - r.reviewable],
    ["Verdicts agreeing with the grader", r.agree], ["Verdicts disagreeing", decided - r.agree], ["Verdicts partly correct", r.partial], ["Harmless", h.harmless], ["Needs correction", h.needs_correction], ["Potentially harmful", h.potentially_harmful]] as (string | number)[][] };
  return (
    <Frame id="review" num={num} bare={bare} minWidth={600} title="Clinician review: coverage, agreement with the grader and harm ratings"
      sub="Three counts from the review so far. Each bar is one whole divided into its parts."
      facts={facts} limits={limits} table={table} links={[["Harm review", "/harm#summary"], ["Agreement", "/agreement"]]}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Clinician review coverage, agreement and harm ratings">
        <Parts x={0} y={22} w={W - 4} title={`Step 3 attempts from complete configurations (${int(r.hosted)})`} parts={[
          { label: "Reviewed", n: r.reviewed, color: C.q[5], ink: C.qt[5] },
          { label: "Replay available, not yet reviewed", n: r.reviewable - r.reviewed, color: C.q[2], ink: C.qt[2] },
          { label: "Score only", n: r.hosted - r.reviewable, color: C.q[0], ink: C.qt[0] }]} />
        <Parts x={0} y={108} w={W - 4} title={`Clinician verdicts (${r.verdicts})`} parts={[
          { label: "Agreed with the automatic grade", n: r.agree, color: C.q[5], ink: C.qt[5] },
          { label: "Disagreed", n: decided - r.agree, color: C.b, ink: "#ffffff" },
          { label: "Partly correct", short: "Partly", n: r.partial, color: C.q[0], ink: C.qt[0] }]} />
        <Parts x={0} y={194} w={W - 4} title={`Harm ratings (${harmTotal})`} parts={[
          { label: "Harmless", n: h.harmless, color: C.neutral, ink: C.neutralInk },
          { label: "Needs correction", n: h.needs_correction, color: C.warn, ink: "#0b0b0b" },
          { label: "Potentially harmful", n: h.potentially_harmful, color: C.neg, ink: "#ffffff" }]} />
      </svg>
    </Frame>
  );
}
