"use client";

import Link from "next/link";
import { useState } from "react";
import table from "@/data/step3-table.json";
import { figureUrl } from "@/lib/paper-figures";

function formatScore({passed, n}: {passed: number; n: number}) {
  return n ? `${passed}/${n} (${(100 * passed / n).toFixed(1)}%)` : "—";
}

export default function Step3Breakdown() {
  const [full, setFull] = useState(false);
  const models = table.models.map((m, i) => ({ ...m, i }))
    .filter(m => !full || table.total.cells[m.i].n === table.total.cases * 3);
  const rows = [...table.questions, { ...table.total, key: "" }];
  const figure = full ? "step3-full" : "step3";

  function renderRow(row: typeof rows[number], index: number) {
    const pool = models.reduce((sum, m) => {
      const c = row.cells[m.i];
      return { passed: sum.passed + c.passed, n: sum.n + c.n };
    }, { passed: 0, n: 0 });
    return <tr key={row.key} className={row.key ? "" : "border-t-2 border-border font-semibold"}>
      <th scope="row" className="sticky left-0 z-10 w-[clamp(11rem,33vw,21rem)] min-w-[clamp(11rem,33vw,21rem)] whitespace-normal! border-r border-border text-left">
        {row.key ? <Link className="link" href={`/tasks?step=step3&type=${row.key}`}>{index + 1}. {row.label}</Link> : row.label}
      </th>
      <td className="num">{row.cases}</td><td className="num whitespace-nowrap bg-panel-2">{formatScore(pool)}</td>
      {models.map(m => {
        const cell = row.cells[m.i];
        const params = new URLSearchParams({step: "step3", source: m.key});
        if (row.key) params.set("type",row.key);
        return <td key={m.key} className="num whitespace-nowrap">{cell.n ?
          <Link className="link" href={`/runs?${params}`}>{formatScore(cell)}</Link> : "—"}</td>;
      })}
    </tr>;
  }

  return <section id="step3" className="card scroll-mt-16 overflow-hidden">
    <div className="space-y-2 px-4 py-3">
      <h2 className="text-base font-semibold">Step 3 · Results by clinical question</h2>
      <p className="text-sm text-muted">{table.total.cases} distinct cases across {table.questions.length} questions. Each cell shows strict passes / scored attempts. Pooled totals count each attempt once. Select a question for its cases or a score for its runs.</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm">Coverage <select value={full ? "full" : "all"} onChange={e => setFull(e.target.value === "full")}>
          <option value="all">All Step 3 configurations</option><option value="full">Three attempts on every case</option>
        </select></label>
        <a className="btn btn-sm" href={figureUrl(figure,"csv")}>Download table CSV</a>
        <a className="btn btn-sm" href={figureUrl(figure,"png")}>Figure PNG</a>
        <a className="btn btn-sm" href={figureUrl(figure,"svg")}>Figure SVG</a>
        <Link className="link text-sm" href="/visuals#step3">View paper figure</Link>
      </div>
    </div>
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Step 3 results table">
      <table className="tbl">
        <thead><tr><th className="sticky left-0 z-10 border-r border-border">Clinical question</th><th className="num">Cases</th>
          <th className="num">Pooled total</th>{models.map(m => <th key={m.key} className="num">{m.label}</th>)}</tr></thead>
        <tbody>{table.questions.map(renderRow)}</tbody>
        <tfoot>{renderRow(rows[rows.length-1],table.questions.length)}</tfoot>
      </table>
    </div>
  </section>;
}
