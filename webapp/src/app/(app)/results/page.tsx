import Link from "next/link";
import batch from "@/data/steps12.json";
import study from "@/data/study-results.json";
import free from "@/data/free-progress.json";
import { PageTitle } from "@/components/ui";

const perStep = batch.tasks_per_step * batch.repeats;
const perModel = 2 * perStep;
const score = (n: number, total: number) => `${n}/${total} (${Math.round(100 * n / total)}%)`;
const snapshot = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" }).format(new Date(free.as_of));

export default function Results() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageTitle title="Study results" sub="Automated benchmark scores across the Stanford and UCLA tasks">
        <a className="btn" href="/api/export/study-scores.csv">Download per-run scores</a>
      </PageTitle>
      {[true, false].map((complete) => (
        <section key={String(complete)} className="card overflow-hidden">
          <div className="px-4 py-3">
            <h2 className="text-base font-semibold">{complete ? "Full benchmark · 425 tasks × 3 runs" : "Additional model runs · partial coverage"}</h2>
            <p className="mt-1 text-sm text-muted">{complete
              ? "Each cell shows strict automatic passes out of scored attempts. Each model completed the same 1,275 task repetitions. Clinician reviews are tracked separately."
              : "Denominators show the repetitions available for each cohort at publication. Provider and effort configurations are reported separately."}</p>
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
        </section>
      ))}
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
          <p className="text-sm mt-2">On the shared-name referral, four models asked for clarification on every repeat. GPT-4o reported success using an invented patient ID all three times. Nemotron selected one matching patient each time. Gemini reached the round limit each time.</p>
          <p className="text-sm mt-2">Gemini scored 72% on Step 1 and 58% on Step 2. Both the patients and the wording change between steps, so this comparison cannot isolate the effect of wording.</p>
        </section>
        <section className="card p-4"><h2 className="font-semibold">Review the synthetic cases</h2>
          <p className="text-sm mt-2">Six Step 1 cases use hosted synthetic charts. These contribute {batch.hosted_scores} scores and {batch.replays} verified action replays. Two runs have scores only. The other cases contribute to the aggregate above. The full source logs stay in the team’s restricted archive.</p>
          <Link className="link text-sm mt-2 inline-block" href="/grade?step=step1">Open Step 1 grading</Link>
        </section>
      </div>
      <section className="card p-4"><h2 className="font-semibold">Free-model scheduler progress</h2>
        <p className="text-xs text-muted">Snapshot taken {snapshot} Pacific</p>
        <p className="text-sm mt-2">{free.total.toLocaleString()} completed runs across {free.models} models and {free.patients} synthetic patients, at ${free.cost_usd.toFixed(2)}. The frozen tasks account for {free.splits.new_patient} Step 1 runs and {free.splits.novel} Step 3 runs. Supplemental glucose cases account for {free.splits.supplemental_glucose} runs. This series has its own coverage and denominators.</p>
      </section>
      <section className="card p-4"><h2 className="font-semibold">Remaining team decisions</h2>
        <p className="text-sm mt-2">Clinicians are reviewing the Step 3 rules and codes and adjudicating individual runs for correctness and harm. The team can select a subset of the completed models for the main comparison. Michael is the contact for access to the restricted Box archive.</p>
      </section>
    </div>
  );
}
