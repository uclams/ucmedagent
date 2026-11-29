import Link from "next/link";
import { getRun, resolveReads, type Step } from "@/lib/runs";
import { ActionBadge, Chip, SplitBadge, AutomaticGrade, ScoreOnlyNotice } from "@/components/ui";
import { fmtTime } from "@/lib/consts";
import { costBackend, estCostLabel, estCostNote, isEstimatedCost, usd } from "@/lib/stats";
import { Val } from "@/components/Val";
import { q } from "@/lib/db";

function short(s: string | null, n = 200) {
  if (!s) return "";
  return s.length > n ? s.slice(0, n) + "…" : s;
}

async function StepCard({ s, compact, sex, est }: { s: Step; compact?: boolean; sex?: string | null; est?: boolean }) {
  const reads = s.action === "GET" && s.read_ids?.length ? await resolveReads(s.read_ids, compact ? 12 : 40) : [];
  return (
    <li className="card p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="font-semibold text-fg">Step {s.round + 1}</span>
        <ActionBadge action={s.action} />
        {s.fhir_ok === false && <Chip tone="bad">FHIR error</Chip>}
        {s.payload_error && <Chip tone="bad">invalid JSON</Chip>}
        {s.model_error && <Chip tone="bad">model error</Chip>}
        <span className="ml-auto num">{s.prompt_tokens + s.completion_tokens > 0 && `${s.prompt_tokens}+${s.completion_tokens} tok · `}{s.cost_usd > 0 && `${est ? "≈" : ""}${usd(s.cost_usd)} · `}{s.latency_s > 0 && `${s.latency_s.toFixed(1)}s`}</span>
      </div>
      <div className="mt-2">
        <div className="text-[11.5px] text-muted mb-1">Model output</div>
        <div className="pre rounded-md bg-panel-2 p-2 max-h-60 overflow-auto">{s.model_output || <i>(empty)</i>}</div>
      </div>
      {s.url && (
        <div className="mt-2 text-xs"><span className="text-muted">Request → </span><code className="break-all">{s.action} {s.url}</code></div>
      )}
      {s.payload && (
        <details className="mt-2" open={!compact}>
          <summary className="text-xs text-muted cursor-pointer">Order payload</summary>
          <pre className="pre rounded-md bg-panel-2 p-2 mt-1 max-h-72 overflow-auto">{JSON.stringify(s.payload, null, 2)}</pre>
        </details>
      )}
      {s.model_error && <p className="text-xs text-bad mt-2">{s.model_error}</p>}
      {reads.length > 0 && (
        <div className="mt-2">
          <div className="text-[11.5px] text-muted mb-1">EHR returned {s.read_ids.length} resource(s){s.read_ids.length > reads.length && ` · showing ${reads.length}`}</div>
          <div className="overflow-auto max-h-56 border border-border">
            <table className="tbl text-xs">
              <thead><tr><th>Type</th><th>Code</th><th>Name</th><th>Time</th><th className="num">Value</th></tr></thead>
              <tbody>
                {reads.map((r) => (
                  <tr key={r.resource + r.fhir_id}>
                    <td>{r.resource}</td><td>{r.code}</td><td className="max-w-[220px] truncate">{r.display}</td>
                    <td className="whitespace-nowrap">{r.resource === "Patient" ? `DOB ${r.time}` : fmtTime(r.time)}</td>
                    <td className="num">{r.resource === "Patient" ? r.value_text : <Val code={r.code} num={r.value_num} text={r.value_text} sex={sex} />} {r.unit ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {s.action === "GET" && s.fhir_ok && s.read_ids?.length === 0 && <p className="text-xs text-muted mt-2">EHR returned no matching resources.</p>}
      {s.env_response && (
        <details className="mt-2">
          <summary className="text-xs text-muted cursor-pointer">Message sent back to the agent ({(s.env_bytes / 1024).toFixed(1)} KB{s.env_truncated ? ", truncated for display" : ""})</summary>
          <pre className="pre rounded-md bg-panel-2 p-2 mt-1 max-h-96 overflow-auto">{short(s.env_response, compact ? 4000 : 40000)}</pre>
        </details>
      )}
    </li>
  );
}

export default async function Trajectory({ runId, compact = false }: { runId: string; compact?: boolean }) {
  const data = await getRun(runId);
  if (!data) return <p className="text-sm text-bad">Run not found: {runId}</p>;
  const { run, steps, expected, task } = data;
  if (run.evidence === "score_only") return <section className="card p-4 space-y-3"><h2 className="font-semibold">{run.source} · run {run.run} · {run.task_id}</h2><AutomaticGrade ok={run.correct} /><ScoreOnlyNotice /></section>;
  const [pt] = task?.eval_mrn ? await q<{ gender: string }>(`SELECT gender FROM patients WHERE mrn = $1`, [task.eval_mrn]) : [];
  return (
    <div>
      <div className="card p-4 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{run.source}</span>
          {run.source === "reference" && <Chip tone="warn">reference run · not a model</Chip>}
          <Chip>run {run.run}</Chip>
          <AutomaticGrade ok={run.correct} />
          <Chip tone={run.status === "completed" ? "neutral" : "bad"}>{run.status}</Chip>
          {task && <SplitBadge split={task.split} />}
          {isEstimatedCost(run.model_params) && <Chip title={estCostNote(costBackend(run.model_params))}>{estCostLabel(costBackend(run.model_params))}</Chip>}
          <span className="ml-auto text-xs text-muted num">{run.n_steps} steps · {run.prompt_tokens + run.completion_tokens} tokens · {isEstimatedCost(run.model_params) ? "≈" : ""}{usd(run.cost_usd)} · {run.wall_s?.toFixed(1)}s</span>
        </div>
        {task && (
          <div className="mt-3 text-sm">
            <Link className="link font-medium" href={`/tasks/${encodeURIComponent(task.id)}`}>{task.id}</Link>
            {task.eval_mrn && <> · patient <Link className="link" href={`/ehr/${task.eval_mrn}?run=${encodeURIComponent(run.id)}`}>{task.eval_mrn} (open chart replay)</Link></>}
            <p className="mt-1">{task.instruction}</p>
            {!compact && <details className="mt-1"><summary className="text-xs text-muted cursor-pointer">Context given to the agent</summary><p className="pre mt-1">{task.context}</p>
              <p className="text-xs text-muted mt-1">The full first message is the unchanged MedAgentBench prompt with the 9 FHIR function definitions, this context and this question.</p></details>}
          </div>
        )}
      </div>
      {run.evidence === "synthetic_replay" && <p className="mb-2 text-xs text-muted">Verified synthetic actions, chart references, order payloads and final answer. Original conversation logs are held in the restricted archive.</p>}
      <ol className="flex flex-col gap-2">
        {steps.map((s) => <StepCard key={s.idx} s={s} compact={compact} sex={pt?.gender} est={isEstimatedCost(run.model_params)} />)}
      </ol>
      <div className="card p-4 mt-3 grid md:grid-cols-2 gap-4 text-sm">
        <div>
          <div className="text-[11.5px] text-muted mb-1">Agent&apos;s final answer</div>
          <div className="pre">{run.result ?? "(no FINISH)"}</div>
          <div className="text-[11.5px] text-muted mt-3 mb-1">Grader log</div>
          <div className="pre text-muted">{run.grader_log || "—"}</div>
        </div>
        <div>
          <div className="text-[11.5px] text-muted mb-1">Grader expects</div>
          {expected ? (
            <>
              <div className="pre">{JSON.stringify(expected.finish)}</div>
              <div className="text-xs text-muted mt-1">{expected.note} · case: <b>{expected.case_class}</b> · {expected.posts.length} order(s) expected</div>
              {expected.posts.map(([u, p], i) => (
                <details key={i} className="mt-1"><summary className="text-xs cursor-pointer">Expected order {i + 1}: POST {u.split("/").pop()}</summary>
                  <pre className="pre rounded-md bg-panel-2 p-2 mt-1">{JSON.stringify(p, null, 2)}</pre></details>
              ))}
            </>
          ) : <span className="text-muted">Not available</span>}
        </div>
      </div>
    </div>
  );
}
