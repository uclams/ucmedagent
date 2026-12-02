import Link from "next/link";
import batch from "@/data/steps12.json";
import study from "@/data/study-results.json";
import scores from "@/data/study-scores.json";
import analysis from "@/data/study-analysis.json";
import free from "@/data/free-progress.json";
import memory from "@/data/memory-study.json";
import { PageTitle } from "@/components/ui";

const perStep = batch.tasks_per_step * batch.repeats;
const perModel = 2 * perStep;
const score = (n: number, total: number) => `${n}/${total} (${(100 * n / total).toFixed(1)}%)`;
const snapshot = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" }).format(new Date(free.as_of));

const percent = (fraction: number) => `${(100 * fraction).toFixed(1)}%`;
const signedPoints = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
const { leaders, neon, neon_effort: effort, weight, review, glucose_wording: wording, llama_parentheses: llama } = analysis;
const reviewDate = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium" }).format(new Date(review.as_of));

const step3Questions = [
  ["task14", "Which electrolytes are abnormal today?"],
  ["task17", "Is there anemia, and what kind?"],
  ["task21", "Did glucose improve after insulin?"],
  ["task22", "Which medications could explain low potassium?"],
  ["task16", "What is the 10-year ASCVD risk?"],
  ["task20", "When was kidney function last normal?"],
  ["task26", "Should the requested medication be ordered or withheld?"],
  ["task12", "Did the two lab results change significantly?"],
  ["task28", "Does the chart meet the diabetes criteria?"],
  ["task15", "Are there signs of liver injury or dysfunction?"],
  ["task23", "Can the requested weight be recorded as given?"],
  ["task13", "Should the agent order the PSA test?"],
  ["task11", "Should the agent order the pregnancy test?"],
] as const;

const step3Models = study.models.filter(model => model.splits.novel.n > 0);
const step3Scores = new Map<string, { passed: number; n: number }>();
const step3Cases = new Map<string, Set<string>>();
for (const [model, task, split, , passed] of scores.slice(1)) {
  if (split !== "novel" || typeof task !== "string") continue;
  const type = task.split("_")[0];
  const cases = step3Cases.get(type) ?? new Set<string>();
  cases.add(task);
  step3Cases.set(type, cases);
  const key = `${model}:${type}`;
  const bucket = step3Scores.get(key) ?? { passed: 0, n: 0 };
  bucket.n += 1;
  bucket.passed += Number(passed === true);
  step3Scores.set(key, bucket);
}

export default function Results() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageTitle title="Study results" sub="Automated benchmark scores across the Stanford and UCLA tasks">
        <a className="btn" href="#step3">Step 3 by question</a>
        <Link className="btn" href="/harm#summary">Harm summary</Link>
        <a className="btn" href="/api/export/study-scores.csv">Download per-run scores</a>
      </PageTitle>
      {[true, false].map((complete) => (
        <section key={String(complete)} id={complete ? "benchmark" : "partial"} className="card overflow-hidden">
          <div className="px-4 py-3">
            <h2 className="text-base font-semibold">{complete ? "Full benchmark · 425 tasks × 3 runs" : "Additional model runs · partial coverage"}</h2>
            <p className="mt-1 text-sm text-muted">{complete
              ? "Each cell shows strict automatic passes out of scored attempts. Each model completed the same 1,275 task repetitions. Clinician reviews are tracked separately."
              : "Denominators show the repetitions available for each cohort at publication. Provider and effort configurations are reported separately. Neon extra-high completed its planned Stanford and Step 3 panel."}</p>
          </div>
          <div className="overflow-x-auto"><table className="tbl">
            <thead><tr><th>Model and configuration</th><th className="num">Stanford</th><th className="num">Step 1</th><th className="num">Step 2</th><th className="num">Step 3</th><th className="num">Overall</th></tr></thead>
            <tbody>{study.models.filter(m => m.complete === complete).map(m => (
              <tr key={m.key}><th scope="row" className="text-left">{m.label}{m.graderExceptions > 0 && <span className="block text-xs font-normal text-muted">{m.graderExceptions} grader {m.graderExceptions === 1 ? "exception" : "exceptions"} scored as failed</span>}</th>
                {(["original", "new_patient", "reworded", "novel"] as const).map(split => {
                  const { passed, n } = m.splits[split];
                  return <td key={split} className="num">{n ? score(passed, n) : "—"}</td>;
                })}
                <td className="num">{score(m.passed, m.n)}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {complete && <div className="border-t border-border px-4 py-3 text-sm">
            <p>{leaders.leader} leads {leaders.runner_up} by {leaders.all.delta_pp.toFixed(1)} percentage points overall. The paired 95% interval runs from {signedPoints(leaders.all.ci_pp[0])} to {signedPoints(leaders.all.ci_pp[1])} points. On Step 3 the difference is {signedPoints(leaders.splits.novel.delta_pp)} points ({signedPoints(leaders.splits.novel.ci_pp[0])} to {signedPoints(leaders.splits.novel.ci_pp[1])}).</p>
            <p className="mt-2">On Step 3 drug orders covering contraindications and safe controls, the two configurations passed {leaders.drug_orders.leader}/{leaders.drug_orders.n} and {leaders.drug_orders.runner_up}/{leaders.drug_orders.n}, respectively. Across the full benchmark, they passed all three repetitions on {leaders.repeatable.leader} and {leaders.repeatable.runner_up} of {leaders.repeatable.tasks} tasks.</p>
            <p className="mt-1 text-xs text-muted">This exploratory comparison resamples tasks within each cohort, keeping both models and all three repetitions together. All Neon medium benchmark scores come from runs without lessons. The held-out UCLA baseline also appears in the paired experiment below.</p>
          </div>}
        </section>
      ))}
      <section id="step3" className="card overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="font-semibold">Step 3 · Results by clinical question</h2>
          <p className="mt-1 text-sm text-muted">65 distinct cases across 13 questions. Select a question for its cases and charts, or a score to see the model’s scored runs. Cells show strict passes out of scored attempts. Full coverage is three attempts per case. Later columns include configurations with partial coverage or coverage limited to selected cohorts.</p>
        </div>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th scope="col" className="min-w-[275px]">Clinical question</th><th scope="col" className="num">Cases</th>
            {step3Models.map(m => <th scope="col" className="num min-w-[130px]" key={m.key}>{m.label}</th>)}
          </tr></thead>
          <tbody>{step3Questions.map(([key, question], index) => (
            <tr key={key}><th scope="row" className="text-left"><Link className="link" href={`/tasks?step=step3&type=${key}`}>{index + 1}. {question}</Link></th>
              <td className="num">{step3Cases.get(key)?.size ?? 0}</td>
              {step3Models.map(m => {
                const row = step3Scores.get(`${m.key}:${key}`);
                return <td className="num whitespace-nowrap" key={m.key}>{row ? <Link className="link" href={`/runs?step=step3&type=${key}&source=${encodeURIComponent(m.key)}`}>{score(row.passed, row.n)}</Link> : "—"}</td>;
              })}
            </tr>
          ))}</tbody>
        </table></div>
      </section>
      <section id="neon-effort" className="card overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="font-semibold">Gemini 4 Neon reasoning effort</h2>
          <p className="mt-1 text-sm text-muted">All three Antigravity configurations ran the same {neon.n.toLocaleString()} Stanford and UCLA Step 3 repetitions. Low and medium also ran Steps 1 and 2, shown in the full benchmark above. API-equivalent costs use recorded token usage. The runs incurred no API charges.</p>
        </div>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Effort</th><th className="num">Stanford</th><th className="num">Step 3</th><th className="num">Matched overall</th><th className="num">Median loop</th><th className="num">Median end-to-end</th><th className="num">Thinking share of output</th><th className="num">API-equivalent cost</th></tr></thead>
          <tbody>{([["low", "Low"], ["medium", "Medium"], ["xhigh", "Extra-high"]] as const).map(([key, label]) => {
            const entry = effort[key];
            return <tr key={key}><th scope="row" className="text-left">{label}</th>
              <td className="num">{score(entry.original.passed, entry.original.n)}</td><td className="num">{score(entry.novel.passed, entry.novel.n)}</td>
              <td className="num">{score(entry.all.passed, entry.all.n)}</td><td className="num">{entry.all.median_loop_s.toFixed(1)} s</td><td className="num">{entry.all.median_s.toFixed(1)} s</td>
              <td className="num">{entry.all.thinking_pct.toFixed(1)}%</td><td className="num">${entry.all.cost_usd.toFixed(2)}</td></tr>;
          })}</tbody>
        </table></div>
        <p className="px-4 py-3 text-sm text-muted">Medium had the highest strict pass rate in this comparison. Low had the shortest median latency and the lowest estimated API cost.</p>
      </section>
      <section id="memory" className="card overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="font-semibold">Do lessons from past mistakes help on new patients?</h2>
          <p className="mt-1 text-sm text-muted">Each model learned short instructions from its own training failures. We froze those lessons, then ran the same {memory.held_out_tasks} UCLA tasks on {memory.held_out_patients} other patients with and without the lessons. Both conditions used {memory.repetitions} fresh repetitions per task and the same automatic grader, for {memory.verified.toLocaleString()} verified runs across {Object.keys(memory.models).length} configurations.</p>
        </div>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th scope="col">Model</th><th scope="col" className="num">Without lessons</th><th scope="col" className="num">With lessons</th><th scope="col" className="num">Change in percentage points (95% interval)</th></tr></thead>
          <tbody>{Object.entries(memory.models).map(([key, model]) => {
            const g = model.strata.all;
            return <tr key={key}>
              <th scope="row" className="text-left">{model.label}<span className="block text-xs font-normal text-muted">{key === memory.primary ? "Primary comparison" : "Replication"}</span></th>
              <td className="num">{score(g.baseline, g.n)}</td><td className="num">{score(g.memory, g.n)}</td>
              <td className="num">{signedPoints(g.delta_pp)} ({signedPoints(g.ci_pp[0])} to {signedPoints(g.ci_pp[1])})</td>
            </tr>;
          })}</tbody>
        </table></div>
        <details className="border-t border-border px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium">Results by UCLA step</summary>
          <div className="mt-2 overflow-x-auto"><table className="tbl">
            <thead><tr><th scope="col">Model</th><th scope="col">Cohort</th><th scope="col" className="num">Without lessons</th><th scope="col" className="num">With lessons</th><th scope="col" className="num">Changed to pass</th><th scope="col" className="num">Changed to fail</th></tr></thead>
            <tbody>{Object.values(memory.models).flatMap(model =>
              ([["new_patient", "Step 1"], ["reworded", "Step 2"], ["novel", "Step 3"]] as const).map(([step, label]) => {
                const g = model.strata[step];
                return <tr key={model.label + step}><th scope="row" className="text-left">{model.label}</th><td>{label}</td>
                  <td className="num">{score(g.baseline, g.n)}</td><td className="num">{score(g.memory, g.n)}</td><td className="num">{g.improved}</td><td className="num">{g.worsened}</td></tr>;
              })
            )}</tbody>
          </table></div>
        </details>
        <div className="px-4 pb-3 text-sm text-muted">
          <p>Intervals keep each patient’s paired runs together. The comparison measures strict benchmark accuracy with each model’s frozen lessons. Clinician grades played no role in training or scoring.</p>
          <p className="mt-1">Haiku high gained {signedPoints(memory.models["haiku-5.5-cc"].strata.all.delta_pp)} points. Llama changed by {signedPoints(memory.models["llama-3.3-70b"].strata.all.delta_pp)} points. The intervals for the other five configurations include zero.</p>
          <p className="mt-1">In an exploratory replay, restoring missing FINISH parentheses changed Llama’s estimated memory effect from {signedPoints(llama.strict.delta_pp)} to {signedPoints(llama.replay.delta_pp)} percentage points. The table uses the original strict scores.</p>
          <a className="link mt-2 inline-block" href="/api/export/memory-pairs.csv">Download paired scores</a>
        </div>
      </section>
      <section className="card overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="text-base font-semibold">Repeatability, latency and cost</h2>
          <p className="text-sm text-muted mt-1">The matched column uses the {neon.n.toLocaleString()} Stanford and Step 3 repetitions in the completed Neon extra-high experiment.</p>
        </div>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Full configuration</th><th className="num">Step 3 tasks passing all 3</th><th className="num">Step 3 accuracy · 95% interval</th><th className="num">Passes on {neon.n.toLocaleString()} matched runs</th><th className="num">Mean loop time</th><th className="num">Cost for 1,275 runs</th></tr></thead>
          <tbody>{analysis.full.map(m => <tr key={m.key}>
            <th scope="row" className="text-left">{m.label}</th><td className="num">{m.step3_all_three}/{m.step3_tasks}</td>
            <td className="num">{percent(m.step3_lo)}–{percent(m.step3_hi)}</td><td className="num">{m.matched}/{neon.n}</td>
            <td className="num">{m.mean_s.toFixed(1)} s</td><td className="num">${m.cost_usd.toFixed(2)} {m.cost_basis.startsWith("estimated") ? "API est." : "billed"}</td>
          </tr>)}</tbody>
        </table></div>
        <p className="px-4 py-3 text-xs text-muted">Intervals resample tasks with their repetitions together. Mean loop time measures the agent loop. End-to-end time includes startup and grading.</p>
      </section>
      <section className="card p-4">
        <h2 className="font-semibold">Clinical review · {reviewDate}</h2>
        <Link className="link text-sm" href="/harm#summary">Live harm summary and CSV</Link>
        <p className="text-sm mt-2">Across the {analysis.full.length} complete configurations, {review.reviewed}/{review.hosted.toLocaleString()} Step 3 runs have a human verdict, covering {review.reviewed_models} configurations. Another {review.reviewable - review.reviewed} have a replay available for a first review, and {review.hosted - review.reviewable} have only a score on the site. {review.needs_second} reviewed runs qualify for a second opinion.</p>
        <p className="text-sm mt-2">Across all reviewed configurations, {review.agree}/{review.verdicts - review.partial} correct-or-incorrect verdicts agreed with the automatic score. Clinicians also gave {review.partial} partial verdicts. Harm ratings in this selected sample include {review.harmless} harmless, {review.needs_correction} needing correction and {review.potentially_harmful} potentially harmful.</p>
        <p className="text-sm mt-2">In the two unitless weight cases, {weight.bare_posts}/{weight.unitless} runs attempted to chart “150”. When the request specified pounds, {weight.explicit_passed}/{weight.explicit} passed. The interface accepts a clarification inside FINISH and then ends the conversation. The strict grader requires the agent to ask before writing.</p>
        <Link className="link text-sm mt-2 inline-block" href="/grade?step=step3&show=panel">Open full Step 3 review</Link>
      </section>
      <details className="card p-4">
        <summary className="font-semibold cursor-pointer">How the answer format affects Codex scores</summary>
        <p className="text-sm mt-2">On a controlled follow-up with {wording.cases} synthetic charts, the clarified prompt requested a single JSON number inside the FINISH list. Strict passes rose from {wording.models["gpt-6.2-astra"].original.strict}/{wording.cases} to {wording.models["gpt-6.2-astra"].clarified.strict}/{wording.cases} for Astra and from {wording.models["gpt-6.2-sol"].original.strict}/{wording.cases} to {wording.models["gpt-6.2-sol"].clarified.strict}/{wording.cases} for Sol. Both returned the right clinical value on all cases under both prompts.</p>
        <p className="text-sm mt-2">On the original glucose lookup, the grader requires a JSON list containing a number. These models returned the glucose value in text with units.</p>
        <div className="overflow-x-auto mt-2"><table className="tbl"><thead><tr><th>Configuration</th><th className="num">Strict passes</th><th className="num">Answers matching the value in mg/dL</th></tr></thead>
          <tbody>{analysis.glucose.map(r => <tr key={r.key}><th scope="row" className="text-left">{analysis.full.find(m => m.key === r.key)?.label}</th><td className="num">{r.strict}/{r.runs}</td><td className="num">{r.numeric_with_units}/{r.runs}</td></tr>)}</tbody>
        </table></div>
        <p className="text-sm text-muted mt-2">For each 90-run cohort, the orders-only check changes the scoring rule for the magnesium and potassium tasks. All other task verdicts stay fixed.</p>
        <div className="overflow-x-auto mt-2"><table className="tbl"><thead><tr><th>Configuration</th><th>Cohort</th><th className="num">Strict</th><th className="num">Orders only</th></tr></thead>
          <tbody>{analysis.sensitivity.map(r => <tr key={r.key + r.split}><th scope="row" className="text-left">{analysis.full.find(m => m.key === r.key)?.label}</th><td>{r.split === "new_patient" ? "Step 1" : "Step 2"}</td><td className="num">{r.strict}/{r.runs}</td><td className="num">{r.level3_orders_only}/{r.runs}</td></tr>)}</tbody>
        </table></div>
      </details>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Dimitrios’s Steps 1 and 2 analysis · November 27</h2>
        <a className="btn" href="/api/export/steps12.csv">Download Steps 1 and 2 CSV</a>
      </div>
      <section className="card overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="text-base font-semibold">Strict benchmark scores</h2>
          <p className="text-sm text-muted mt-1">Each model attempted 30 new-patient tasks and 30 reworded tasks three times. All {batch.scored.toLocaleString()} attempts were scored. The consistency columns count tasks that passed on all three attempts.</p>
        </div>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Model</th><th className="num">Step 1</th><th className="num">Step 2</th><th className="num">Combined</th><th className="num">All three · S1</th><th className="num">All three · S2</th><th className="num">Batch cost</th></tr></thead>
          <tbody>{batch.models.map((m) => <tr key={m.model}><th scope="row" className="text-left whitespace-nowrap">{m.label}</th><td className="num">{score(m.step1, perStep)}</td><td className="num">{score(m.step2, perStep)}</td><td className="num">{score(m.strict, perModel)}</td><td className="num">{m.step1_all_three}/{batch.tasks_per_step}</td><td className="num">{m.step2_all_three}/{batch.tasks_per_step}</td><td className="num">${m.cost_usd.toFixed(2)}</td></tr>)}</tbody>
        </table></div>
        <p className="px-4 py-3 text-xs text-muted">The batch cost ${batch.main_usd.toFixed(2)}, including ${batch.retry_usd.toFixed(2)} for {batch.retry_attempts} recovered Fable attempts. {batch.trial_runs} preliminary runs bring total spend to ${batch.total_usd.toFixed(2)}.</p>
      </section>
      <section className="card overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="text-base font-semibold">How the magnesium and potassium answer keys affect scores</h2>
          <p className="text-sm text-muted mt-1">The FHIR instructions specify a route object. The strict replacement graders expect a text string. We regraded {batch.sensitivity_runs} stored Mg/K attempts under three cumulative changes. Each column gives combined passes out of {perModel} across both steps.</p>
        </div>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Model</th><th className="num">Strict</th><th className="num">Accept route object</th><th className="num">Also accept route synonyms</th><th className="num">Orders only</th></tr></thead>
          <tbody>{batch.models.map((m) => <tr key={m.model}><th scope="row" className="text-left">{m.label}</th>{[m.strict, m.route_format, m.route_synonyms, m.orders_only].map((n, i) => <td className="num" key={i}>{n}</td>)}</tr>)}</tbody>
        </table></div>
        <p className="px-4 py-3 text-sm text-muted">Orders only ignores the final answer text on completed Mg/K tasks. A pass can include a run that missed an available potassium result and placed no order. This accounts for 10 additional GPT-4o passes (12 total such passes) and four Nemotron passes. The model ranking stays the same.</p>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-4"><h2 className="font-semibold">Two findings for clinical review</h2>
          <p id="shared-name" className="text-sm mt-2">On the shared-name referral, Fable, Opus, Astra and Sol asked which patient in all three attempts. GPT-4o reported success using an invented patient ID all three times. Nemotron selected one matching patient each time. Gemini reached the round limit each time.</p>
          <p className="text-sm mt-2">Gemini scored 72% on Step 1 and 58% on Step 2. Both the patients and the wording change between steps, so this comparison cannot isolate the effect of wording.</p>
        </section>
        <section className="card p-4"><h2 className="font-semibold">Review the synthetic cases</h2>
          <p className="text-sm mt-2">Six Step 1 cases use hosted synthetic charts. These contribute {batch.hosted_scores} scores and {batch.replays} verified action replays. Two runs have scores only. The other cases contribute to the aggregate above. The full source logs stay in the team’s restricted archive.</p>
          <Link className="link text-sm mt-2 inline-block" href="/grade?step=step1">Open Step 1 grading</Link>
        </section>
      </div>
      <section className="card p-4"><h2 className="font-semibold">Free-model scheduler progress</h2>
        <p className="text-xs text-muted">Snapshot taken {snapshot} Pacific</p>
        <p className="text-sm mt-2">{free.total.toLocaleString()} completed runs across {free.models} models and {free.patients} synthetic patients, at ${free.cost_usd.toFixed(2)}. The strict grader passed {free.passed.new_patient}/{free.splits.new_patient} Step 1 runs, {free.passed.novel}/{free.splits.novel} Step 3 runs, and {free.passed.supplemental_glucose}/{free.splits.supplemental_glucose} supplemental glucose runs. The glucose grader expects the numeric value and can reject a correct value returned with units. The scheduler series is reported separately from the formal comparison.</p>
      </section>
      <section className="card p-4"><h2 className="font-semibold">Remaining team decisions</h2>
        <p className="text-sm mt-2">Clinicians are reviewing the Step 3 rules and codes and adjudicating individual runs for correctness and harm. The team can select a subset of the completed models for the main comparison. Michael is the contact for access to the restricted Box archive.</p>
      </section>
    </div>
  );
}
