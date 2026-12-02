import Link from "next/link";
import { PageTitle } from "@/components/ui";
import analysis from "@/data/study-analysis.json";
import study from "@/data/study-results.json";
import memory from "@/data/memory-study.json";
import step3 from "@/data/step3-table.json";

export const metadata = { title: "Key findings" };
const pct = (n: number, d: number) => `${(100*n/d).toFixed(1)}%`;
const pp = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
const ci = (range: number[]) => `${pp(range[0])} to ${pp(range[1])} points`;

function Finding({title, children, links}: {
  title: string; children: React.ReactNode; links: [string,string][];
}) {
  return <section className="card flex flex-col p-5"><h2 className="mb-2 text-lg font-semibold">{title}</h2>
    <div className="space-y-2 text-sm leading-relaxed">{children}</div>
    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-sm">{links.map(([label,href]) =>
      <Link className="link" key={href} href={href}>{label}</Link>)}</div>
  </section>;
}

export default function KeyFindings() {
  const {leaders, weight, glucose, neon_effort: effort, llama_parentheses: syntax} = analysis;
  const full = study.models.filter(m => m.complete);
  const best = full.find(m => m.label === leaders.leader)!;
  const second = full.find(m => m.label === leaders.runner_up)!;
  const q = (key: string) => step3.questions.find(r => r.key === key)!.total;
  const labs = q("task12"), drugs = q("task26");
  const haiku = memory.models["haiku-5.5-cc"].strata.all;
  const llama = memory.models["llama-3.3-70b"].strata.all;
  return <div className="mx-auto max-w-6xl space-y-4">
    <PageTitle title="Key findings" sub="What the benchmark, controlled follow-ups and reviewed cases each show.">
      <Link className="btn" href="/visuals">Paper figures</Link><Link className="btn" href="/results">Study results</Link>
    </PageTitle>
    <div className="grid gap-4 md:grid-cols-2">
      <Finding title="Neon medium and Fable were close overall" links={[["Performance figure","/visuals#performance"],["Benchmark table","/results#benchmark"]]}>
        <p>Across the {full.length} configurations that ran all 425 cases three times, Neon medium passed {best.passed.toLocaleString()}/{best.n.toLocaleString()} ({pct(best.passed,best.n)}). Fable passed {second.passed.toLocaleString()}/{second.n.toLocaleString()} ({pct(second.passed,second.n)}). Their paired 95% interval for the difference spans {ci(leaders.all.ci_pp)}.</p>
        <p>Step 3 separated them. Neon passed {best.splits.novel.passed}/{best.splits.novel.n} and Fable passed {second.splits.novel.passed}/{second.splits.novel.n}, a {leaders.splits.novel.delta_pp.toFixed(1)}-point difference (95% interval {ci(leaders.splits.novel.ci_pp)}).</p>
      </Finding>
      <Finding title="The clinical question changed the result" links={[["Inspect all 13 questions","/results#step3"],["Sample case figure","/visuals#cases"]]}>
        <p>Across all configurations with Step 3 data, comparing two lab results produced {labs.passed}/{labs.n} strict passes ({pct(labs.passed,labs.n)}). Deciding whether to order a medication produced {drugs.passed}/{drugs.n} ({pct(drugs.passed,drugs.n)}). These pooled counts include configurations with one or three attempts per case.</p>
        <p>In the medication cases, a correct response sometimes required withholding an order and sometimes required placing one. The figure reports those outcomes separately.</p>
      </Finding>
      <Finding title="A high pass rate can hide repeated failures" links={[["Consistency figure","/visuals#consistency"]]}>
        <p>Of {leaders.repeatable.tasks} cases, Neon medium passed all three attempts on {leaders.repeatable.leader}, and Fable did so on {leaders.repeatable.runner_up}. Fable had a lower overall pass rate yet passed every attempt on more cases.</p>
      </Finding>
      <Finding title="Some strict failures came from answer format" links={[["Scoring experiment","/results#answer-format"],["Validation and scoring figure","/visuals#format"]]}>
        <p>On the original glucose lookup, Sol and Astra each scored {glucose[0].strict}/{glucose[0].runs} despite returning the correct glucose value with units and a timestamp on every attempt. The answer key expected a numeric list.</p>
        <p>In a separate six-chart test, explicitly requesting one JSON number raised Astra from {analysis.glucose_wording.models["gpt-6.2-astra"].original.strict}/6 to {analysis.glucose_wording.models["gpt-6.2-astra"].clarified.strict}/6. Both models retrieved the right value under both wordings.</p>
      </Finding>
      <Finding title="Ambiguity produced observable safety failures" links={[["Shared-name example","/visuals#shared-name"],["Inspect the weight cases","/tasks?step=step3&type=task23"],["Harm ratings","/visuals#harm"]]}>
        <p>In Dimitrios’s shared-name case, four models asked which patient on every attempt. GPT-4o reported success with an invented ID three times. In the separate Step 3 weight cases, {weight.bare_posts}/{weight.unitless} attempts wrote “150” without a unit. The study expected clarification first.</p>
        <p>Clinicians rated selected runs for potential harm. Those ratings describe the reviewed sample and support case-by-case inspection.</p>
      </Finding>
      <Finding title="Extra reasoning effort took longer and scored lower" links={[["Matched effort table","/results#neon-effort"],["Cost and time figure","/visuals#efficiency"]]}>
        <p>On the same {effort.medium.all.n.toLocaleString()} Stanford and Step 3 attempts, Neon scored {pct(effort.low.all.passed,effort.low.all.n)} at low effort, {pct(effort.medium.all.passed,effort.medium.all.n)} at medium and {pct(effort.xhigh.all.passed,effort.xhigh.all.n)} at extra-high. Median loop time was {effort.medium.all.median_loop_s} seconds at medium and {effort.xhigh.all.median_loop_s} seconds at extra-high.</p>
      </Finding>
      <Finding title="Lessons from past mistakes helped some models" links={[["Paired experiment and intervals","/results#memory"]]}>
        <p>On {memory.held_out_tasks} held-out UCLA cases, Haiku high gained {haiku.delta_pp.toFixed(1)} points (95% interval {ci(haiku.ci_pp)}). Llama lost {Math.abs(llama.delta_pp).toFixed(1)} points under strict scoring (95% interval {ci(llama.ci_pp)}). In an exploratory replay that restored missing parentheses in final calls, Llama’s change was {pp(syntax.replay.delta_pp)} points.</p>
      </Finding>
    </div>
  </div>;
}
