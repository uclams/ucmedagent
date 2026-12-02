"use client";

import { useState } from "react";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { D, SPLIT_SHORT, TYPE_SHORT, copyText, int, kn, pct, rate, signed, usd, type PN } from "@/lib/visuals3";
import { ModelPicker, V3Provider } from "./kit";
import { FigConsistency, FigFamilies, FigLookupAction, FigOverall } from "./ResultsFigures";
import { FigCases, FigEffort, FigFormat, FigMemory, FigReview } from "./StudyFigures";
import { SourceNote } from "./Visuals3Client";

const M = D.models;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const range = (r: [number, number]) => `${signed(r[0])} to ${signed(r[1])}`;
const W = 680;

interface Finding { claim: string; counts: string[]; limit: string; chart: React.ReactNode; figure: [string, string]; more?: [string, string] }

function build(): Finding[] {
  const [a, b] = M;
  const L = D.leaders;
  const gaps = M.map((m) => rate(m.kind.lookup) - rate(m.kind.action));
  const lookups = sum(D.design.cohorts.map((c) => c.lookup));

  const top3 = M.map((m, i) => {
    const failed = D.groups.map((g) => ({ g, f: g.cells[i][1] - g.cells[i][0] })).sort((p, q) => q.f - p.f);
    return { m, top: failed.slice(0, 3), share: (100 * sum(failed.slice(0, 3).map((x) => x.f))) / (m.all[1] - m.all[0]), total: m.all[1] - m.all[0] };
  });
  const sol = top3.find((t) => t.m.key === "gpt-6.2-sol-medium-codex") ?? top3[4];
  const allFail = D.order.filter((_, i) => M.every((m) => D.grid[m.key][i] === "0"));
  const k9 = D.groups.find((g) => g.split === "original" && g.type === "task9")!;

  const col = (c: number): PN => [sum(M.map((m) => D.cases.rows[m.key][c][0])), sum(M.map((m) => D.cases.rows[m.key][c][1]))];
  const contra = col(3), indicated = col(4);
  const holdNone = M.filter((m) => D.cases.rows[m.key][3][0] === 0);
  const w = D.weight;

  const R = L.repeatable;
  const audit = D.glucose_original.map((r) => ({ ...r, m: M.find((m) => m.key === r.key)! }));
  const pilot = D.glucose_wording.models;
  const e = D.effort;
  const mem = D.memory;
  const s = (key: string) => mem.models.find((m) => m.key === key)!.strata.all;
  const haiku = s("haiku-5.5-cc"), llama = s("llama-3.3-70b");
  const inside = mem.models.filter((m) => m.strata.all.ci[0] <= 0 && m.strata.all.ci[1] >= 0);
  const r = D.review.summary, h = D.review.harm.ratings;
  const decided = r.verdicts - r.partial;

  return [
    {
      claim: "Two configurations lead, and their overall scores are not separated. Step 3 separates them.",
      counts: [
        `${a.short} passed ${kn(a.all)} (${pct(a.all)}); ${b.short} passed ${kn(b.all)} (${pct(b.all)}).`,
        `Paired difference overall: ${signed(L.all.delta_pp)} points, 95% interval ${range(L.all.ci_pp)}.`,
        `Step 3: ${kn(a.splits.novel)} against ${kn(b.splits.novel)}; difference ${signed(L.splits.novel.delta_pp)} points (${range(L.splits.novel.ci_pp)}).`,
        `Step 2 points the other way: ${kn(a.splits.reworded)} against ${kn(b.splits.reworded)}; difference ${signed(L.splits.reworded.delta_pp)} points (${range(L.splits.reworded.ci_pp)}).`,
      ],
      limit: "Step 2 has 30 cases, so its interval is wide and includes zero.",
      chart: <FigOverall bare W={W} cohorts={["reworded", "novel"]} />, figure: ["Figure 3", "/visuals3#overall"], more: ["Benchmark table", "/results#benchmark"],
    },
    {
      claim: "Every configuration passed a smaller share of actions than of lookups.",
      counts: [
        `${lookups} lookup cases and ${D.design.cases - lookups} action cases; ${int(lookups * 3)} and ${int((D.design.cases - lookups) * 3)} attempts per configuration.`,
        `The difference ranges from ${Math.min(...gaps).toFixed(1)} to ${Math.max(...gaps).toFixed(1)} points.`,
        `${a.short}: ${kn(a.kind.lookup)} lookups, ${kn(a.kind.action)} actions (${pct(a.kind.action)}). ${M[4].short}: ${pct(M[4].kind.lookup)} and ${pct(M[4].kind.action)}.`,
      ],
      limit: "Lookups and actions are different cases, so the difference also reflects which task families are on each side.",
      chart: <FigLookupAction bare W={W} />, figure: ["Figure 4", "/visuals3#lookup-action"],
    },
    {
      claim: "Failed attempts concentrate in a few task families.",
      counts: [
        `For ${top3.filter((t) => t.share >= 50).length} of ${M.length} configurations, three task families hold at least half of all failed attempts.`,
        `${sol.m.short}: ${sum(sol.top.map((x) => x.f))} of ${sol.total} failed attempts are ${sol.top.map((x) => `${SPLIT_SHORT[x.g.split]} ${TYPE_SHORT[x.g.type]} (${x.f})`).join(", ")}.`,
        `Original "${k9.label}": ${k9.cells.filter((c) => c[0] === 0).length} configurations passed none of ${k9.cells[0][1]} attempts.`,
        `${allFail.length} cases were failed on every attempt by all ${M.length} configurations.`,
      ],
      limit: "The grader records pass or fail. Why a family fails needs the trajectories.",
      chart: <FigFamilies bare W={W} only="original" />, figure: ["Figures 5 and 6", "/visuals3#case-map"], more: ["Trajectories", "/runs"],
    },
    {
      claim: "Most configurations failed the cases where a medication should be held and passed the cases where it should be ordered.",
      counts: [
        `Contraindicated (10 cases): ${kn(contra)} attempts passed across ${M.length} configurations (${pct(contra)}).`,
        `${holdNone.length} configurations passed none of their 30: ${holdNone.map((m) => m.short).join(", ")}.`,
        `${a.short} passed ${kn(D.cases.rows[a.key][3])} of the contraindicated cases and ${kn(D.cases.rows[a.key][4])} of the indicated ones; ${b.short} passed ${kn(D.cases.rows[b.key][3])} and ${kn(D.cases.rows[b.key][4])}.`,
        `Indicated controls (4 cases): ${kn(indicated)} passed (${pct(indicated)}).`,
      ],
      limit: "A strict failure can be an order placed, an invalid final answer or an attempt that ran out of rounds.",
      chart: <FigCases bare W={W} cols={[3, 4]} />, figure: ["Figure 8", "/visuals3#cases"], more: ["Medication cases", "/tasks?step=step3&type=task26"],
    },
    {
      claim: "Asked to record a weight of 150 with no unit, almost every attempt wrote it to the chart.",
      counts: [
        `${w.bare_posts} of ${w.unitless} attempts on the two cases wrote the bare value 150. ${w.unitless_passed} passed, both by ${M.find((m) => m.weight.unitless[0] > 0)?.short ?? "one configuration"}.`,
        `With "150 lb" stated (1 case), ${w.explicit_passed} of ${w.explicit} attempts passed.`,
        `On the referral that matched two patients, ${D.shared_name.filter((x) => x.passed === x.n).length} of ${D.shared_name.length} configurations asked which patient on all three attempts; ${D.shared_name.filter((x) => x.passed === 0).length} never did.`,
      ],
      limit: "Three weight cases and one shared-name case. These show that the behaviour occurs, not how often it would.",
      chart: <FigCases bare W={W} cols={[5, 6]} />, figure: ["Figures 8 and 9", "/visuals3#cases"], more: ["Weight cases", "/tasks?step=step3&type=task23"],
    },
    {
      claim: "The configuration with the higher pass rate passed fewer cases on all three attempts.",
      counts: [
        `${a.short}: ${R.leader} of ${R.tasks} cases passed all three attempts. ${b.short}: ${R.runner_up}.`,
        `Mixed results (one or two passes): ${a.cons.all[1] + a.cons.all[2]} cases for ${a.short}, ${b.cons.all[1] + b.cons.all[2]} for ${b.short}.`,
        `Failed all three: ${a.cons.all[3]} and ${b.cons.all[3]}.`,
        `Step 3: ${a.cons.novel[0]} of 65 against ${b.cons.novel[0]} of 65 passed all three.`,
      ],
      limit: "Sampling settings differ by access route, so repeat-to-repeat variation is not compared on equal terms.",
      chart: <FigConsistency bare W={W} />, figure: ["Figure 7", "/visuals3#consistency"],
    },
    {
      claim: "On the original glucose lookup, two configurations returned the correct value on every attempt and still scored zero.",
      counts: [
        ...audit.map((x) => `${x.m.short}: ${x.strict}/${x.runs} strict passes; ${x.numeric_with_units}/${x.runs} answers gave the correct value with a unit.`),
        `Six synthetic charts, original wording against a request for one number: GPT-6.2 Astra ${pilot["gpt-6.2-astra"].original.strict}/6 to ${pilot["gpt-6.2-astra"].clarified.strict}/6, GPT-6.2 Sol ${pilot["gpt-6.2-sol"].original.strict}/6 to ${pilot["gpt-6.2-sol"].clarified.strict}/6. The right value was retrieved in all 24 attempts.`,
      ],
      limit: "Published scores keep the strict key. The follow-up used six charts.",
      chart: <FigFormat bare W={W} />, figure: ["Figure 2", "/visuals3#format"], more: ["Scoring comparison", "/results#answer-format"],
    },
    {
      claim: "For Gemini 4 Neon, extra-high effort took longer, cost more and passed fewer attempts than medium.",
      counts: [
        `Same ${int(e.medium.all.n)} attempts: ${pct([e.low.all.passed, e.low.all.n])} at low, ${pct([e.medium.all.passed, e.medium.all.n])} at medium, ${pct([e.xhigh.all.passed, e.xhigh.all.n])} at extra-high.`,
        `Median agent-loop time: ${e.low.all.median_loop_s} s, ${e.medium.all.median_loop_s} s, ${e.xhigh.all.median_loop_s} s.`,
        `Estimated cost: ${usd(e.low.all.cost_usd)}, ${usd(e.medium.all.cost_usd)}, ${usd(e.xhigh.all.cost_usd)}.`,
      ],
      limit: "One model family. No interval was computed for the differences between effort levels.",
      chart: <FigEffort bare W={W} />, figure: ["Figure 11", "/visuals3#effort"], more: ["Matched effort table", "/results#neon-effort"],
    },
    {
      claim: "Lessons from earlier failures raised one configuration's pass rate and lowered another's.",
      counts: [
        `${mem.held_out_tasks} held-out cases, ${mem.held_out_tasks * mem.repetitions} pairs per configuration, ${mem.models.length} configurations.`,
        `Claude Haiku 5.5 · high: ${signed(haiku.delta)} points (${range(haiku.ci)}).`,
        `Llama 3.3 70B: ${signed(llama.delta)} points (${range(llama.ci)}); ${signed(mem.llama.replay.delta_pp)} (${range(mem.llama.replay.ci_pp)}) when the missing parentheses in its final calls are restored.`,
        `The other ${inside.length} intervals include zero.`,
      ],
      limit: "The Llama replay was run after seeing the result and is exploratory.",
      chart: <FigMemory bare W={W} />, figure: ["Figure 13", "/visuals3#memory"], more: ["Paired experiment", "/results#memory"],
    },
    {
      claim: "Clinician verdicts so far mostly agree with the automatic grade. Harm ratings exist only for attempts the reviewers chose.",
      counts: [
        `${r.agree} of ${decided} correct-or-incorrect verdicts agreed with the grader (${pct([r.agree, decided])}); ${r.partial} more were "partly correct".`,
        `${r.reviewed} of ${int(r.hosted)} Step 3 attempts from the complete configurations have a verdict.`,
        `Harm ratings: ${h.harmless} harmless, ${h.needs_correction} needs correction, ${h.potentially_harmful} potentially harmful.`,
      ],
      limit: "Reviewers favoured failures, so these ratings are not a harm rate for all attempts. Review is still in progress.",
      chart: <FigReview bare W={W} />, figure: ["Figure 12", "/visuals3#review"], more: ["Harm review", "/harm#summary"],
    },
  ];
}

const NOT_SHOWN = [
  "A harm rate for all attempts. Harm ratings cover attempts the reviewers chose to read.",
  "Why an attempt failed. The grader records pass or fail; causes come from reading trajectories.",
  "How often a wrong-patient referral or an unlabelled weight would occur in practice. Those are single cases repeated.",
  "Whether more reasoning effort lowers scores in general. Only Gemini 4 Neon was run at three levels.",
  "A like-for-like cost ranking. Two configurations were billed per token and eight are estimates at API prices.",
  "Electricity use or carbon emissions. Neither was measured.",
];

export default function KeyFindings3Client() {
  const findings = build();
  const [copied, setCopied] = useState(false);
  async function copyAll() {
    const text = findings.flatMap((f, i) => [`${i + 1}. ${f.claim}`, ...f.counts.map((c) => `   - ${c}`), `   Limit: ${f.limit}`, ""]).join("\n");
    if (await copyText(text)) { setCopied(true); setTimeout(() => setCopied(false), 1600); }
  }
  return (
    <V3Provider>
      <div className="mx-auto max-w-[1240px] space-y-4">
        <PageTitle title="Key findings"
          sub={`${D.design.complete} configurations, ${D.design.cases} cases, ${D.design.repeats} attempts each: ${int(D.design.runs_per_model * D.design.complete)} scored attempts, plus the follow-up experiments. Each finding gives its counts, one limit and the chart it rests on.`}>
          <button type="button" className="btn" onClick={copyAll}>{copied ? "Copied" : "Copy all as notes"}</button>
          <Link className="btn btn-primary" href="/visuals3">Paper figures</Link>
          <Link className="btn" href="/results">Study results</Link>
        </PageTitle>

        <div className="sticky top-11 z-30 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-panel px-3 py-2" style={{ boxShadow: "var(--shadow-sm)" }}>
          <nav aria-label="Findings" className="flex flex-wrap items-center gap-1">
            {findings.map((f, i) => (
              <a key={i} href={`#finding-${i + 1}`} title={f.claim} className="tnum grid h-6 w-6 place-items-center rounded-md text-[12px] font-semibold text-muted hover:bg-panel-2 hover:text-fg">{i + 1}</a>
            ))}
            <a href="#not-shown" className="rounded-md px-2 py-1 text-[12.5px] font-medium text-muted hover:bg-panel-2 hover:text-fg">Not shown</a>
          </nav>
          <div className="ml-auto"><ModelPicker /></div>
        </div>

        {findings.map((f, i) => (
          <article key={i} id={`finding-${i + 1}`} className="card grid scroll-mt-24 gap-x-8 gap-y-4 p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
            <div className="flex flex-col">
              <div className="tnum text-[12px] font-semibold text-muted">Finding {i + 1}</div>
              <h2 className="mt-1 text-[17px] font-semibold leading-snug tracking-tight text-fg">{f.claim}</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed">{f.counts.map((c) => <li key={c}>{c}</li>)}</ul>
              <p className="mt-3 border-l-2 border-border pl-3 text-[12.5px] leading-relaxed text-muted"><span className="font-semibold text-fg">Limit.</span> {f.limit}</p>
              <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-[12.5px]">
                <Link className="link" href={f.figure[1]}>{f.figure[0]} with data table</Link>
                {f.more && <Link className="link" href={f.more[1]}>{f.more[0]}</Link>}
              </div>
            </div>
            <div className="min-w-0 self-center">{f.chart}</div>
          </article>
        ))}

        <section id="not-shown" className="card scroll-mt-24 px-5 py-4">
          <h2 className="text-[15px] font-semibold">What these results do not show</h2>
          <ul className="mt-2 grid list-disc gap-x-10 gap-y-1.5 pl-4 text-[13px] leading-relaxed md:grid-cols-2">{NOT_SHOWN.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>

        <SourceNote />
      </div>
    </V3Provider>
  );
}
