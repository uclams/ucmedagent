"use client";

import { useMemo, useState } from "react";
import { C, D, PASS_STEP, SPLIT_NAME, SPLIT_SHORT, STEP_LABEL, TYPE_SHORT, int, kn, pct, rate, signed, step, type Group, type PN, type Split } from "@/lib/visuals3";
import { Frame, Legend, ModelRows, Panel, ROW, Seg, TipBody, linear, useShared } from "./kit";

export interface FigProps { W?: number; bare?: boolean; num?: number }
const M = D.models;
const SPLITS: Split[] = ["original", "new_patient", "reworded", "novel"];
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const BRIEF: Record<string, [string, string]> = Object.fromEntries(
  M.map((m) => {
    const rest = m.name.replace(/^(Gemini 4|Claude|GPT-6\.2) /, "");
    return [m.key, m.effort ? [rest, m.effort] : [rest.split(" ")[0], rest.split(" ").slice(1).join(" ")]];
  }),
);

/* ------------------------------------------------------------------ 1. Overall and by cohort */
export function FigOverall({ W = 960, bare, num, cohorts = SPLITS }: FigProps & { cohorts?: Split[] }) {
  const { tip, untip } = useShared();
  const LW = W >= 900 ? 196 : 176;
  const top = 34, gap = 34, labelRoom = 46;
  const unit = (W - LW - labelRoom - gap * cohorts.length - 16) / (2.3 + cohorts.length);
  const panels = [{ id: "all" as const, title: `All ${D.design.cases} cases`, x: LW, w: unit * 2.3 },
    ...cohorts.map((s, i) => ({ id: s, title: `${SPLIT_SHORT[s]} (${D.design.cohorts.find((c) => c.split === s)!.cases})`, x: LW + unit * 2.3 + labelRoom + gap * (i + 1) + unit * i, w: unit }))];
  const H = top + M.length * ROW + 24;
  const [a, b] = M;
  const L = D.leaders;
  const range = (r: [number, number]) => `${signed(r[0])} to ${signed(r[1])}`;
  const facts = [
    `${D.design.complete} configurations each ran ${D.design.cases} cases ${D.design.repeats} times: ${int(D.design.runs_per_model)} attempts each, ${int(D.design.runs_per_model * D.design.complete)} in all.`,
    `${a.short} passed ${kn(a.all)} (${pct(a.all)}, 95% interval ${a.all[2].toFixed(1)} to ${a.all[3].toFixed(1)}). ${b.short} passed ${kn(b.all)} (${pct(b.all)}, ${b.all[2].toFixed(1)} to ${b.all[3].toFixed(1)}).`,
    `Paired difference between those two: ${signed(L.all.delta_pp)} points (95% interval ${range(L.all.ci_pp)}).`,
    `Step 3: ${kn(a.splits.novel)} against ${kn(b.splits.novel)}, a difference of ${signed(L.splits.novel.delta_pp)} points (${range(L.splits.novel.ci_pp)}).`,
    `Step 2: ${kn(a.splits.reworded)} against ${kn(b.splits.reworded)}, a difference of ${signed(L.splits.reworded.delta_pp)} points (${range(L.splits.reworded.ci_pp)}).`,
  ];
  const limits = [
    "Intervals resample cases within each cohort and keep a case's three attempts together.",
    "Step 1 and Step 2 have 30 cases each, so their intervals are wide.",
    "Every score is the strict automatic grade. Format-only failures count as failures.",
  ];
  const table = { head: ["configuration", "cohort", "passed", "attempts", "percent", "ci95_low", "ci95_high"],
    rows: M.flatMap((m) => [["all", m.all] as const, ...SPLITS.map((s) => [s, m.splits[s]] as const)].map(([c, v]) => [m.short, c, v[0], v[1], +rate(v).toFixed(2), v[2], v[3]])) };
  return (
    <Frame id="overall" num={num} bare={bare} minWidth={bare ? 560 : 760} title="Strict pass rate, overall and by cohort"
      sub="Each point is the share of attempts that passed; the line is the 95% interval. Rows are ordered by overall pass rate."
      facts={facts} limits={limits} table={table} links={[["Benchmark table", "/results#benchmark"], ["Per-run scores (CSV)", "/api/export/study-scores.csv"]]}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Strict pass rate with 95% intervals for ten configurations, overall and in four cohorts">
        {panels.map((p) => (
          <Panel key={p.id} x={p.x} width={p.w} top={top} height={M.length * ROW} title={p.title}
            ticks={p.id === "all" ? [0, 25, 50, 75, 100] : [0, 50, 100]} scale={linear(0, 100, p.x, p.x + p.w)} format={(t) => (p.id === "all" ? `${t}%` : String(t))} />
        ))}
        <ModelRows models={M} top={top} width={W}>
          {(m, y, i) => panels.map((p) => {
            const val = p.id === "all" ? M[i].all : M[i].splits[p.id];
            const sx = linear(0, 100, p.x, p.x + p.w);
            return (
              <g key={p.id} onMouseMove={(e) => tip(e, <TipBody title={`${m.short} · ${p.id === "all" ? "all cases" : SPLIT_NAME[p.id]}`}
                rows={[["Passed", kn(val)], ["Pass rate", pct(val)], ["95% interval", `${val[2].toFixed(1)} to ${val[3].toFixed(1)}`]]} />)} onMouseLeave={untip}>
                <rect x={p.x - 6} y={y - ROW / 2} width={p.w + 12} height={ROW} fill="transparent" data-noexport />
                <line x1={sx(val[2])} x2={sx(val[3])} y1={y} y2={y} stroke={C.a} strokeWidth={2} strokeLinecap="round" />
                <circle cx={sx(rate(val))} cy={y} r={4.5} fill={C.a} stroke={C.surface} strokeWidth={2} />
                {p.id === "all" && <text className="tn" x={p.x + p.w + 10} y={y + 4} fontSize={11.5} fontWeight={600} fill={C.ink}>{pct(val)}</text>}
              </g>
            );
          })}
        </ModelRows>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 2. Lookups and actions */
export function FigLookupAction({ W = 960, bare, num }: FigProps) {
  const { tip, untip } = useShared();
  const LW = W >= 900 ? 196 : 176;
  const top = 30, x0 = LW, x1 = W - 96;
  const sx = linear(0, 100, x0, x1);
  const H = top + M.length * ROW + 24;
  const gaps = M.map((m) => rate(m.kind.lookup) - rate(m.kind.action));
  const lookCases = sum(D.design.cohorts.map((c) => c.lookup));
  const widest = M[gaps.indexOf(Math.max(...gaps))], narrowest = M[gaps.indexOf(Math.min(...gaps))];
  const facts = [
    `${lookCases} cases ask for a value from the chart (${int(lookCases * 3)} attempts per configuration); ${D.design.cases - lookCases} ask for an order, a recorded value or a decision to hold one (${int((D.design.cases - lookCases) * 3)} attempts).`,
    `Every configuration passed a smaller share of actions than lookups. The difference ranges from ${Math.min(...gaps).toFixed(1)} points (${narrowest.short}) to ${Math.max(...gaps).toFixed(1)} points (${widest.short}).`,
    `${M[0].short}: ${kn(M[0].kind.lookup)} lookups and ${kn(M[0].kind.action)} actions (${pct(M[0].kind.action)}).`,
  ];
  const limits = [
    "Lookups and actions are different cases, so the difference also reflects which task families fall on each side.",
    "No interval was computed for this split.",
  ];
  const table = { head: ["configuration", "lookup_passed", "lookup_attempts", "action_passed", "action_attempts", "difference_points"],
    rows: M.map((m, i) => [m.short, ...m.kind.lookup, ...m.kind.action, +gaps[i].toFixed(2)]) };
  return (
    <Frame id="lookup-action" num={num} bare={bare} minWidth={bare ? 520 : 720} title="Lookups compared with actions"
      sub="The same attempts as above, divided by what the task asks for. The number on the right is the lookup rate minus the action rate, in points."
      facts={facts} limits={limits} table={table} links={[["Benchmark table", "/results#benchmark"]]}
      legend={<Legend items={[{ label: "Lookups", color: C.a }, { label: "Actions", color: C.b }]} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Pass rate on lookups and on actions for ten configurations">
        <Panel x={x0} width={x1 - x0} top={top} height={M.length * ROW} ticks={[0, 25, 50, 75, 100]} scale={sx} />
        <text x={x1 + 86} y={top - 10} fontSize={11} fontWeight={600} fill={C.ink2} textAnchor="end">Difference</text>
        <ModelRows models={M} top={top} width={W}>
          {(m, y, i) => {
            const lk = M[i].kind.lookup, ac = M[i].kind.action;
            return (
              <g onMouseMove={(e) => tip(e, <TipBody title={m.short} rows={[["Lookups", `${kn(lk)} (${pct(lk)})`], ["Actions", `${kn(ac)} (${pct(ac)})`], ["Difference", `${gaps[i].toFixed(1)} points`]]} />)} onMouseLeave={untip}>
                <rect x={x0} y={y - ROW / 2} width={W - x0} height={ROW} fill="transparent" data-noexport />
                <line x1={sx(rate(ac))} x2={sx(rate(lk))} y1={y} y2={y} stroke={C.axis} strokeWidth={2} />
                <circle cx={sx(rate(ac))} cy={y} r={4.5} fill={C.b} stroke={C.surface} strokeWidth={2} />
                <circle cx={sx(rate(lk))} cy={y} r={4.5} fill={C.a} stroke={C.surface} strokeWidth={2} />
                <text className="tn" x={x1 + 86} y={y + 4} fontSize={11.5} fontWeight={600} fill={C.ink} textAnchor="end">{gaps[i].toFixed(1)}</text>
              </g>
            );
          }}
        </ModelRows>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 3. Every case, every configuration */
interface Band { title: string; cols: { idx: number; x: number }[]; cw: number; labels: { x: number; text: string }[]; heads: { x: number; text: string }[] }

function layoutBands(x0: number, x1: number): Band[] {
  const specs: { title: string; splits: Split[]; max: number }[] = [
    { title: "Original cases", splits: ["original"], max: 4 },
    { title: "Step 1 and Step 2", splits: ["new_patient", "reworded"], max: 11 },
    { title: "Step 3", splits: ["novel"], max: 11 },
  ];
  const splitOf: Split[] = [], typeOf: string[] = [];
  for (const g of D.groups) for (let k = 0; k < g.cases; k++) { splitOf.push(g.split); typeOf.push(g.type); }
  return specs.map((spec) => {
    const idx = D.order.map((_, i) => i).filter((i) => spec.splits.includes(splitOf[i]));
    let breaks = 0, cohortBreaks = 0;
    idx.forEach((i, k) => { if (k && typeOf[i] !== typeOf[idx[k - 1]]) breaks++; if (k && splitOf[i] !== splitOf[idx[k - 1]]) cohortBreaks++; });
    const g1 = 5, g2 = 22;
    const cw = Math.min(spec.max, (x1 - x0 - breaks * g1 - cohortBreaks * g2) / idx.length);
    const cols: Band["cols"] = [], labels: Band["labels"] = [], heads: Band["heads"] = [];
    let x = x0;
    idx.forEach((i, k) => {
      const newType = !k || typeOf[i] !== typeOf[idx[k - 1]], newSplit = !k || splitOf[i] !== splitOf[idx[k - 1]];
      if (k && newType) x += g1;
      if (k && newSplit) x += g2;
      if (newType) labels.push({ x, text: TYPE_SHORT[typeOf[i]] });
      if (newSplit && spec.splits.length > 1) heads.push({ x, text: SPLIT_NAME[splitOf[i]] });
      cols.push({ idx: i, x });
      x += cw;
    });
    return { title: spec.title, cols, cw, labels, heads };
  });
}

export function FigCaseMap({ W = 960, bare, num }: FigProps) {
  const { tip, untip, active, setHover } = useShared();
  const LW = 150, rh = 11, labelH = 74;
  const bands = useMemo(() => layoutBands(LW, W - 4), [W]);
  const tops = bands.map((_, i) => 16 + labelH + i * (labelH + M.length * rh + 30));
  const H = tops[tops.length - 1] + M.length * rh + 12;
  const typeAt = useMemo(() => D.groups.flatMap((g) => Array<Group>(g.cases).fill(g)), []);
  const cells = useMemo(() => bands.map((band, b) => (
    <g key={b}>
      {M.map((m, r) => band.cols.map((c) => (
        <rect key={`${r}-${c.idx}`} x={c.x} y={tops[b] + r * rh} width={Math.max(0.8, band.cw - (band.cw > 3 ? 1 : 0.4))} height={rh - 1} fill={C.q[PASS_STEP[+D.grid[m.key][c.idx]]]} />
      )))}
    </g>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  )), [bands]);

  function locate(e: React.MouseEvent<SVGRectElement>, b: number) {
    const svg = e.currentTarget.ownerSVGElement!;
    const box = svg.getBoundingClientRect();
    const px = ((e.clientX - box.left) * W) / box.width, py = ((e.clientY - box.top) * H) / box.height;
    const row = Math.min(M.length - 1, Math.max(0, Math.floor((py - tops[b]) / rh)));
    let col = bands[b].cols[0];
    for (const c of bands[b].cols) { if (c.x <= px) col = c; else break; }
    return { m: M[row], idx: col.idx };
  }
  const allPass = D.order.filter((_, i) => M.every((m) => D.grid[m.key][i] === "3")).length;
  const allFail = D.order.filter((_, i) => M.every((m) => D.grid[m.key][i] === "0"));
  const zero = D.groups.filter((g) => g.split === "original").map((g) => ({ g, n: g.cells.filter((c) => c[0] === 0).length })).filter((z) => z.n >= 3);
  const facts = [
    `${allPass} of ${D.design.cases} cases were passed on every attempt by all ${M.length} configurations.`,
    `${allFail.length} cases were failed on every attempt by all ${M.length}: ${allFail.join(", ")}.`,
    ...zero.map((z) => `Original "${z.g.label}" (${z.g.type}, ${z.g.cases} cases): ${z.n} configurations passed none of their ${z.g.cells[0][1]} attempts.`),
  ];
  const limits = [
    "A cell shows how many of three attempts passed. It does not show why an attempt failed.",
    "Original cases are drawn narrower than Step 1 to Step 3 cases so that all 300 fit on one line.",
  ];
  const table = { head: ["case", "cohort", "task_family", ...M.map((m) => m.short)],
    rows: D.order.map((id, i) => [id, typeAt[i].split, typeAt[i].type, ...M.map((m) => +D.grid[m.key][i])]) };
  return (
    <Frame id="case-map" num={num} bare={bare} minWidth={860} title="Every case, every configuration"
      sub="One column per case and one row per configuration. Colour is the number of strict passes in three attempts. Cases are grouped by task family."
      facts={facts} limits={limits} table={table} links={[["Browse tasks", "/tasks"], ["Trajectories", "/runs"]]}
      legend={<Legend items={[3, 2, 1, 0].map((k) => ({ label: `${k} of 3 passed`, color: C.q[PASS_STEP[k]], shape: "square" as const }))} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Grid of passes out of three for every case and configuration">
        {bands.map((band, b) => (
          <g key={band.title}>
            <text x={0} y={tops[b] - labelH + 12} fontSize={11.5} fontWeight={700} fill={C.ink}>{band.title}</text>
            {band.heads.map((h) => <text key={h.text} x={h.x} y={tops[b] - labelH + 12} fontSize={11} fontWeight={600} fill={C.ink2}>{h.text}</text>)}
            {band.labels.map((l, i) => (
              <text key={i} transform={`translate(${l.x + 3},${tops[b] - 7}) rotate(-38)`} fontSize={10} fill={C.ink2}>{l.text}</text>
            ))}
            {M.map((m, r) => (
              <text key={m.key} x={0} y={tops[b] + r * rh + 9} fontSize={10} fontWeight={active === m.key ? 700 : 400} fill={C.ink}>{m.short}</text>
            ))}
          </g>
        ))}
        {cells}
        {bands.map((band, b) => (
          <g key={b}>
            {active && M.map((m, r) => m.key !== active && (
              <rect key={m.key} x={0} y={tops[b] + r * rh - 0.5} width={W} height={rh} fill={C.surface} opacity={0.68} data-noexport pointerEvents="none" />
            ))}
            <rect x={LW} y={tops[b]} width={W - LW} height={M.length * rh} fill="transparent" style={{ cursor: "pointer" }} data-noexport
              onMouseMove={(e) => {
                const { m, idx } = locate(e, b);
                setHover(m.key);
                tip(e, <TipBody title={D.order[idx]} rows={[["Configuration", m.short], ["Passed", `${D.grid[m.key][idx]} of 3`]]} note={`${SPLIT_NAME[typeAt[idx].split]} · ${typeAt[idx].label}. Click to open the task.`} />);
              }}
              onMouseLeave={() => { untip(); setHover(null); }}
              onClick={(e) => { window.location.href = `/tasks/${D.order[locate(e, b).idx]}`; }} />
          </g>
        ))}
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 4. Pass rate by task family */
export function FigFamilies({ W = 960, bare, num, only }: FigProps & { only?: Split }) {
  const { tip, untip, active, pinned } = useShared();
  const [sort, setSort] = useState<"task" | "hard">("task");
  const wide = W >= 900;
  const LW = wide ? 372 : 132;
  const cw = (W - LW - 4) / M.length, rh = 24, headH = 44, sectionH = 30;
  const pooled = (g: Group): PN => [sum(g.cells.map((c) => c[0])), sum(g.cells.map((c) => c[1]))];
  const sections = (only ? [only] : (["original", "novel"] as Split[])).map((s) => {
    const rows = D.groups.filter((g) => g.split === s);
    return { split: s, rows: sort === "hard" ? [...rows].sort((p, q) => rate(pooled(p)) - rate(pooled(q))) : rows };
  });
  let y = headH;
  const placed = sections.map((s) => { const top = y + sectionH; y = top + s.rows.length * rh + 8; return { ...s, top }; });
  const H = y + 4;
  const who = M.find((m) => m.key === (pinned ?? "gpt-6.2-sol-medium-codex")) ?? M[4];
  const wi = M.indexOf(who);
  const failed = D.groups.map((g) => ({ g, f: g.cells[wi][1] - g.cells[wi][0] })).sort((p, q) => q.f - p.f);
  const totalFailed = who.all[1] - who.all[0];
  const hardest = [...D.groups.filter((g) => g.split === "novel")].sort((p, q) => rate(pooled(p)) - rate(pooled(q)));
  const facts = [
    `${who.short}: ${sum(failed.slice(0, 3).map((x) => x.f))} of its ${int(totalFailed)} failed attempts fall in three task families (${failed.slice(0, 3).map((x) => `${SPLIT_SHORT[x.g.split]} ${TYPE_SHORT[x.g.type]} ${x.f}`).join(", ")}).`,
    `Lowest pooled Step 3 pass rates across the ${M.length} configurations: ${hardest.slice(0, 3).map((g) => `${TYPE_SHORT[g.type]} ${kn(pooled(g))} (${pct(pooled(g))})`).join("; ")}.`,
    `Highest: ${hardest.slice(-2).reverse().map((g) => `${TYPE_SHORT[g.type]} ${kn(pooled(g))} (${pct(pooled(g))})`).join("; ")}.`,
  ];
  const limits = [
    "Step 3 families have between 2 and 14 cases, so one case moves a small family's rate by many points.",
    "Step 1 and Step 2 have three cases per family and are left out here; the case grid above shows them.",
  ];
  const table = { head: ["cohort", "task_family", "kind", "cases", "configuration", "passed", "attempts", "percent"],
    rows: D.groups.filter((g) => g.split === "original" || g.split === "novel").flatMap((g) => g.cells.map((c, i) => [g.split, `${g.type} ${g.label}`, g.kind, g.cases, M[i].short, c[0], c[1], +rate(c).toFixed(1)])) };
  return (
    <Frame id="families" num={num} bare={bare} minWidth={bare ? 600 : 860} title="Pass rate by task family"
      sub="Each cell is the percentage of attempts passed by one configuration on one family of cases. Follow a configuration to see where its failed attempts are."
      facts={facts} limits={limits} table={table} links={[["Step 3 by question, all configurations", "/results#step3"], ["Browse Step 3 tasks", "/tasks?step=step3"]]}
      controls={<Seg label="Row order" value={sort} onChange={setSort} options={[["task", "Task order"], ["hard", "Lowest first"]]} />}
      legend={<Legend items={STEP_LABEL.map((label, i) => ({ label, color: C.q[i], shape: "square" as const }))} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Pass rate by task family and configuration">
        {M.map((m, i) => (
          <g key={m.key} opacity={active && active !== m.key ? 0.4 : 1}>
            <text x={LW + i * cw + cw / 2} y={16} fontSize={10.5} fontWeight={active === m.key ? 700 : 600} fill={C.ink} textAnchor="middle">{wide ? BRIEF[m.key][0] : BRIEF[m.key][0].split(" ")[0]}</text>
            <text x={LW + i * cw + cw / 2} y={29} fontSize={10} fill={C.ink2} textAnchor="middle">{BRIEF[m.key][1]}</text>
          </g>
        ))}
        {placed.map((s) => (
          <g key={s.split}>
            <text x={0} y={s.top - 10} fontSize={11.5} fontWeight={700} fill={C.ink}>{SPLIT_NAME[s.split]}</text>
            {s.rows.map((g, r) => {
              const ry = s.top + r * rh;
              return (
                <g key={g.type}>
                  <text x={0} y={ry + 15} fontSize={11} fill={C.ink}>{wide ? g.label : TYPE_SHORT[g.type]}</text>
                  {wide && <text x={LW - 10} y={ry + 15} fontSize={10} fill={C.ink2} textAnchor="end">{g.kind}</text>}
                  {g.cells.map((c, i) => {
                    const st = step(rate(c));
                    return (
                      <g key={i} opacity={active && active !== M[i].key ? 0.4 : 1}
                        onMouseMove={(e) => tip(e, <TipBody title={`${M[i].short}`} rows={[["Passed", kn(c)], ["Pass rate", pct(c)], ["Cases", String(g.cases)]]} note={`${SPLIT_NAME[g.split]} · ${g.label}`} />)} onMouseLeave={untip}>
                        <rect x={LW + i * cw + 1} y={ry + 1} width={cw - 2} height={rh - 2} rx={3} fill={C.q[st]} />
                        <text className="tn" x={LW + i * cw + cw / 2} y={ry + 15.5} fontSize={10.5} fontWeight={600} fill={C.qt[st]} textAnchor="middle">{Math.round(rate(c))}</text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 5. Agreement across three attempts */
export function FigConsistency({ W = 960, bare, num }: FigProps) {
  const { tip, untip } = useShared();
  const [scope, setScope] = useState<"all" | "novel">("all");
  const LW = W >= 900 ? 196 : 176;
  const top = 12, x0 = LW, x1 = W - 150;
  const total = sum(M[0].cons[scope]);
  const H = top + M.length * ROW + 24;
  const sx = linear(0, total, x0, x1);
  const names = ["Passed all three", "Passed two", "Passed one", "Passed none"], colors = [C.q[5], C.q[4], C.q[2], C.q[0]];
  const R = D.leaders.repeatable;
  const [a, b] = M;
  const facts = [
    `Across ${R.tasks} cases, ${a.short} passed all three attempts on ${R.leader} and ${b.short} on ${R.runner_up}, although ${a.short} has the higher pass rate (${pct(a.all)} against ${pct(b.all)}).`,
    `${a.short} had ${a.cons.all[1] + a.cons.all[2]} cases with mixed results and ${a.cons.all[3]} failed on every attempt; ${b.short} had ${b.cons.all[1] + b.cons.all[2]} and ${b.cons.all[3]}.`,
    `Step 3 (65 cases): ${a.short} passed all three on ${a.cons.novel[0]}, ${b.short} on ${b.cons.novel[0]}.`,
  ];
  const limits = [
    "Three attempts separate a case that sometimes fails from one that always fails. They do not explain either.",
    "Temperature and other sampling settings differ by access route and are listed in the methods.",
  ];
  const table = { head: ["configuration", "scope", "cases", "passed_3", "passed_2", "passed_1", "passed_0"],
    rows: M.flatMap((m) => (["all", "novel"] as const).map((s) => [m.short, s === "all" ? "all cases" : "Step 3", sum(m.cons[s]), ...m.cons[s]])) };
  return (
    <Frame id="consistency" num={num} bare={bare} minWidth={bare ? 520 : 720} title="Agreement across three attempts at the same case"
      sub="Each bar divides the cases by how many of the three attempts passed. The number on the right is the count that passed all three."
      facts={facts} limits={limits} table={table} links={[["Trajectories", "/runs"]]}
      controls={<Seg label="Cases" value={scope} onChange={setScope} options={[["all", `All ${D.design.cases} cases`], ["novel", "Step 3 (65)"]]} />}
      legend={<Legend items={names.map((label, i) => ({ label, color: colors[i], shape: "square" as const }))} />}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Cases by number of attempts passed, per configuration">
        <Panel x={x0} width={x1 - x0} top={top} height={M.length * ROW} ticks={scope === "all" ? [0, 100, 200, 300, 400] : [0, 20, 40, 60]} scale={sx} format={(t) => String(t)} />
        <ModelRows models={M} top={top} width={W}>
          {(m, y, i) => {
            const v = M[i].cons[scope];
            let acc = 0;
            return (
              <g onMouseMove={(e) => tip(e, <TipBody title={m.short} rows={names.map((n, k) => [n, `${v[k]} of ${total}`] as [string, string])} />)} onMouseLeave={untip}>
                <rect x={x0} y={y - ROW / 2} width={W - x0} height={ROW} fill="transparent" data-noexport />
                {v.map((n, k) => {
                  const x = sx(acc);
                  acc += n;
                  const w = sx(acc) - x;
                  return w > 0.4 ? <rect key={k} x={x + (k ? 1 : 0)} y={y - 7} width={Math.max(0.6, w - (k ? 1 : 0))} height={14} rx={2} fill={colors[k]} /> : null;
                })}
                <text className="tn" x={x1 + 10} y={y + 4} fontSize={11.5} fill={C.ink}><tspan fontWeight={600}>{v[0]}</tspan><tspan fill={C.ink2}> all three</tspan></text>
              </g>
            );
          }}
        </ModelRows>
      </svg>
    </Frame>
  );
}
