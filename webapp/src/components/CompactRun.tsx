import { getRun, type Expected } from "@/lib/runs";
import { diffPayload, VERDICTS } from "@/lib/grading";
import { ActionBadge, Chip, AutomaticGrade, ScoreOnlyNotice } from "@/components/ui";
import { usd } from "@/lib/stats";

function short(v: unknown) {
  if (v === undefined) return <span className="text-muted">—</span>;
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 80 ? s.slice(0, 80) + "…" : s;
}

/** Pair agent POSTs with expected orders by resource type, in order. */
function pairPosts(posts: { url: string | null; payload: Record<string, unknown> | null }[], expected: Expected | null) {
  const pool = [...(expected?.posts ?? [])];
  return posts.map((p) => {
    const kind = (p.url ?? "").split("/").pop();
    const i = pool.findIndex(([u]) => u.split("/").pop() === kind);
    const exp = i >= 0 ? pool.splice(i, 1)[0] : null;
    return { post: p, exp };
  }).concat(pool.map((e) => ({ post: null as never, exp: e })));
}

export default async function CompactRun({ runId, label, blind, pendingVerdict, savedVerdict }: { runId: string; label: string; blind: boolean; savedVerdict?: string; pendingVerdict?: boolean }) {
  const data = await getRun(runId);
  if (!data) return <p className="text-bad text-[12px]">Run not found.</p>;
  const { run, steps, expected } = data;
  const grade = VERDICTS.find((v) => v.v === savedVerdict);
  const posts = steps.filter((s) => s.action === "POST");
  const paired = pairPosts(posts, expected);
  return (
    <div className="card overflow-hidden">
      <div className="section-h flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold">{label}</span>
        {!blind && <span className="font-normal">{run.source} · run {run.run}</span>}
        {!blind && run.source === "reference" && <Chip tone="warn">Reference, not a model</Chip>}
        {grade && <Chip tone={pendingVerdict ? "warn" : grade.v === "correct" ? "ok" : grade.v === "partial" ? "warn" : "bad"}>{pendingVerdict ? "Prior grade awaiting review" : "Your saved grade"} · {grade.label}</Chip>}
        {blind && <Chip>Blind</Chip>}
        <span className="ml-auto font-normal text-[11.5px] text-muted tnum">{run.evidence === "score_only" ? "Replay withheld" : `${run.n_steps} steps`}{!blind && run.cost_usd > 0 ? ` · ${usd(run.cost_usd)}` : ""} · {run.status}</span>
      </div>
      {!blind && (
        <div className="flex items-center gap-2 border-b border-rule px-3 py-1.5 text-[11.5px] text-muted">
          <AutomaticGrade ok={run.correct} />
        </div>
      )}
      {run.evidence === "score_only" ? <ScoreOnlyNotice /> : <>
      <ol className="px-3 py-2.5 flex flex-col gap-1.5">
        {steps.map((s) => (
          <li key={s.idx} className="text-[12.5px]">
            <div className="flex items-start gap-1.5">
              <span className="text-muted num w-5 shrink-0">{s.round + 1}.</span>
              <ActionBadge action={s.action} />
              <div className="min-w-0 flex-1">
                {s.action === "GET" && <code className="break-all text-[11px]">{(s.url ?? "").replace(/^https?:\/\/[^/]+\/fhir\//, "")}</code>}
                {s.action === "GET" && <span className="text-muted text-[11px]"> → {s.fhir_ok === false ? "error" : `${s.read_ids?.length ?? 0} record(s)`}</span>}
                {s.action === "POST" && <code className="text-[11px]">{(s.url ?? "").replace(/^https?:\/\/[^/]+\/fhir\//, "")}{s.payload_error ? " (invalid JSON)" : ""}</code>}
                {s.action === "FINISH" && <code className="text-[11px]">{s.model_output.trim()}</code>}
                {(s.action === "INVALID" || s.model_error) && <span className="pre text-bad">{s.model_error ?? s.model_output.slice(0, 300)}</span>}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="border-t border-rule">
        <div className="px-3 pt-2.5 text-[11.5px] text-muted">Final answer</div>
        <div className="grid grid-cols-2 gap-3 text-[12.5px] px-3 pb-2.5 pt-1">
          <div><span className="text-muted">Agent: </span><code>{run.result ?? "(no FINISH)"}</code></div>
          <div><span className="text-muted">Expected: </span><code>{expected ? JSON.stringify(expected.finish) : "—"}</code></div>
        </div>
        <div className="px-3 pt-2.5 text-[11.5px] text-muted border-t border-rule">Orders vs expected</div>
        {paired.length === 0 && <p className="text-[12.5px] text-muted px-3 py-2">No orders placed, and none expected.</p>}
        {paired.map(({ post, exp }, i) => {
          if (!post) return <p key={i} className="text-[12.5px] px-3 py-2"><Chip tone="bad">Missing</Chip> Expected {exp![0].split("/").pop()} was not placed.</p>;
          if (!exp) return (
            <div key={i} className="px-3 py-2 text-[12.5px]"><Chip tone="bad">Not expected</Chip> {(post.url ?? "").split("/").pop()}: no order of this type was expected
              <details className="mt-1"><summary className="text-[11.5px] cursor-pointer text-muted">Payload</summary><pre className="pre">{JSON.stringify(post.payload, null, 1)}</pre></details></div>
          );
          const rows = diffPayload(exp[1], post.payload ?? {});
          const bad = rows.filter((r) => r.status !== "match");
          return (
            <div key={i} className="px-3 py-2">
              <div className="text-[12.5px] mb-1">{exp[0].split("/").pop()} · {bad.length === 0 ? <Chip tone="ok">all {rows.length} fields match</Chip> : <Chip tone="warn">{bad.length} difference(s), {rows.length - bad.length} match</Chip>}</div>
              {bad.length > 0 && (
                <table className="tbl"><thead><tr><th>Field</th><th>Expected</th><th>Agent</th></tr></thead>
                  <tbody>{bad.map((r) => (
                    <tr key={r.path}><td className="font-mono text-[11px]">{r.path}</td>
                      <td className={r.status === "extra" ? "text-muted" : ""}>{short(r.expected)}</td>
                      <td className={r.status === "missing" ? "text-bad" : r.status === "mismatch" ? "flag-h" : "text-muted"}>{r.status === "missing" ? "missing" : short(r.actual)}{r.status === "extra" ? " (extra field)" : ""}</td></tr>))}
                  </tbody></table>
              )}
            </div>
          );
        })}
      </div></>}
    </div>
  );
}
