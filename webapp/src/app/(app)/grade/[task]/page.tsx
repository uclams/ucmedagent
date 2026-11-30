import Link from "next/link";
import { notFound } from "next/navigation";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { actionQueue, defaultPair, queue, taskOptions } from "@/lib/grading";
import { getRun } from "@/lib/runs";
import CompactRun from "@/components/CompactRun";
import { GradeForm } from "@/components/GradeForm";
import { Chip, SplitBadge } from "@/components/ui";
import { roleOf, stepOf, variantOf, STEP_LABEL, VARIANT_LABEL } from "@/lib/tags";

type Sp = { show?: string; a?: string; b?: string; run?: string; reveal?: string; ref?: string; step?: string; saved?: string; review?: string };

export default async function GradeTask({ params, searchParams }: { params: Promise<{ task: string }>; searchParams: Promise<Sp> }) {
  const rater = await requireUser();
  const taskId = decodeURIComponent((await params).task);
  const sp = await searchParams;
  const [task] = await q<{ id: string; split: string; kind: string; base_type: string; instruction: string; context: string; eval_mrn: string | null; variant_tags: string[]; notes: string | null }>(
    `SELECT id, split, kind, base_type, instruction, context, eval_mrn, variant_tags, notes FROM tasks WHERE id = $1`, [taskId]);
  if (!task) notFound();
  const review = sp.review === "1";
  const focused = !review && sp.show !== "all" && !sp.run && sp.ref !== "1";
  const fullPanel = focused && sp.show === "panel";
  const queueView = fullPanel ? "panel" : focused ? undefined : "all";
  const savedPair = focused && sp.saved === "1" && !!sp.a;
  let opts = await taskOptions(taskId, rater, sp.ref === "1", review, focused && !savedPair, fullPanel);
  const mine = await q<{ run_id: string; verdict: string; harm: string | null; category: string | null; note: string | null; verdict_pending: boolean; pair_run_id: string | null; preference: string | null }>(
    `SELECT run_id, verdict, harm, category, note, verdict_pending, pair_run_id, preference FROM manual_grade_status WHERE task_id = $1 AND rater_email = $2`, [taskId, rater]);
  const mineBy = new Map(mine.map((m) => [m.run_id, m]));
  if (savedPair) opts = opts.filter(r => mineBy.has(r.id) && (r.token === sp.a || r.token === sp.b));
  let [ai, bi] = review ? [0, opts.length > 1 ? 1 : null] : defaultPair(opts, new Set(mineBy.keys()));
  if (sp.run) { const i = opts.findIndex((o) => o.id === sp.run); if (i >= 0) { ai = i; if (bi === i) bi = opts.findIndex((_, j) => j !== i); } }
  if (sp.a && !review) { const i = opts.findIndex((r) => r.token === sp.a); if (i >= 0) ai = i; }
  if (sp.b !== undefined && !review) { const i = opts.findIndex((r) => r.token === sp.b); bi = i >= 0 ? i : null; }
  if (bi === ai) bi = null;
  const A = opts[ai], B = bi !== null && bi >= 0 ? opts[bi] : null;
  const shown = [A, B].filter(Boolean) as typeof opts;
  function forPair(id: string, partner?: string) {
    const g = mineBy.get(id);
    return g ? { verdict: g.verdict, harm: g.harm, category: g.category, note: g.note, preference: g.pair_run_id === partner ? g.preference : null } : undefined;
  }
  const allGraded = shown.length > 0 && shown.every((r) => mineBy.has(r.id));
  const revealed = sp.reveal === "1" || allGraded;
  const blind = !revealed;
  const exp = A ? (await getRun(A.id))?.expected : null;

  const qItems = focused ? await actionQueue(rater, sp.step, fullPanel) : await queue(rater, sp.ref === "1", { step: sp.step });
  const qi = qItems.findIndex((x) => x.task_id === taskId);
  const keep = new URLSearchParams(Object.entries({ show: queueView, ref: sp.ref, step: sp.step }).filter(([, v]) => v) as [string, string][]).toString();
  const hrefFor = (t: string | undefined) => (t ? `/grade/${encodeURIComponent(t)}${keep ? `?${keep}` : ""}` : null);
  const prevHref = qi > 0 ? hrefFor(qItems[qi - 1].task_id) : null;
  const nextHref = savedPair && qi >= 0 ? hrefFor(taskId) :
    (qi >= 0 ? hrefFor(qItems[qi + 1]?.task_id) : hrefFor(qItems[0]?.task_id)) ?? (focused ? `/grade?${keep}` : null);
  const pairQs = (o: Partial<Sp>) => new URLSearchParams(Object.entries({ show: queueView, ref: sp.ref, step: sp.step, a: A?.token, b: B?.token ?? "", reveal: sp.reveal, review: sp.review, ...o }).filter(([, v]) => v !== undefined) as [string, string][]).toString();
  const optLabel = (i: number) => (blind ? `Option ${i + 1}` : `${opts[i].source} · run ${opts[i].run}`);
  const step = stepOf(task), variant = variantOf(task.variant_tags), role = roleOf(task.variant_tags);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Link className="btn btn-sm btn-ghost text-muted" href={`/grade${keep ? `?${keep}` : ""}`}>Queue</Link>
        {prevHref && <Link className="btn btn-sm" href={prevHref}>Previous <kbd className="kbd">k</kbd></Link>}
        {nextHref && <Link className="btn btn-sm" href={nextHref}>Next <kbd className="kbd">j</kbd></Link>}
        <h1 className="text-[16px] font-semibold ml-2">Grade {task.id}</h1>
        <SplitBadge split={task.split} /><Chip>{STEP_LABEL[step] ?? step}</Chip>
        {variant && <Chip tone="accent">{VARIANT_LABEL[variant]}</Chip>}{role && <Chip tone="accent">{role}</Chip>}<Chip>{task.kind}</Chip>
        {qi >= 0 && <span className="text-[12px] text-muted tnum">{qi + 1} of {qItems.length} in queue</span>}
        {sp.saved && <Chip tone="ok">saved</Chip>}
        <span className="ml-auto text-[12px] text-muted">{blind
          ? <>Blind: model names and automatic grades stay hidden until you submit. <Link className="link" href={`?${pairQs({ reveal: "1" })}`}>Reveal now</Link></>
          : <span className="text-muted">Models revealed{allGraded ? " (your grades are saved)" : ""}.</span>}</span>
      </div>

      {sp.run && !opts.some((r) => r.id === sp.run) && <p className="card p-2 mb-2 text-sm">The requested run is unavailable for this comparison. The options below contain reviewable evidence.</p>}
      <section className="card px-4 py-3 mb-3">
        <div className="text-[13px]"><span className="text-muted mr-1.5">Task</span>{task.instruction}</div>
        <details className="mt-2"><summary className="text-[12px] cursor-pointer text-muted">Context given to the agent</summary><p className="pre mt-1">{task.context || "—"}</p></details>
        <details className="mt-1" open><summary className="text-[12px] cursor-pointer text-muted">Expected answer</summary>
          {exp ? (
            <div className="text-[12.5px] mt-1">
              <div>FINISH <code>{JSON.stringify(exp.finish)}</code> · case <b>{exp.case_class}</b> · {exp.note}</div>
              {exp.posts.map(([u, p], i) => <details key={i} className="mt-0.5"><summary className="text-[11px] cursor-pointer">Expected order {i + 1}: POST {u.split("/").pop()}</summary><pre className="pre">{JSON.stringify(p, null, 1)}</pre></details>)}
              {exp.posts.length === 0 && <div className="text-muted">No orders expected.</div>}
            </div>) : <p className="text-[12px] text-muted mt-1">Not available (no reference run for this task).</p>}
        </details>
        {task.eval_mrn && <div className="text-[12px] mt-2"><Link className="link" href={`/ehr/${task.eval_mrn}`}>Open patient chart</Link></div>}
      </section>

      {review && opts.length > 0 && <section className="card p-3 mb-3"><h2 className="font-semibold">Re-review the saved comparison</h2><p className="text-sm">The original page displayed a withheld replay as an absent answer. These source checks supplement the hosted evidence.</p>{opts.map((r, i) => <p className="text-sm mt-1" key={r.id}><b>Model {i === 0 ? "A" : "B"}</b> · {r.source_summary}</p>)}</section>}
      {opts.length === 0 ? <p className="card p-3 text-[12px] text-muted">{review ? "You have no pending comparison on this task." : "No reviewable runs match these filters."}</p> : (
        <>
          {!review && !savedPair && <form method="get" className="flex flex-wrap items-center gap-2 mb-3 text-[12.5px]">
            {queueView && <input type="hidden" name="show" value={queueView} />}{sp.ref && <input type="hidden" name="ref" value={sp.ref} />}{sp.step && <input type="hidden" name="step" value={sp.step} />}{sp.reveal && <input type="hidden" name="reveal" value={sp.reveal} />}
            {(["a", "b"] as const).map((k) => (
              <label key={k} className="flex items-center gap-1.5 text-muted">Model {k.toUpperCase()}
                <select name={k} className="input" defaultValue={k === "a" ? A?.token : B?.token ?? ""}>
                  {k === "b" && <option value="">(none)</option>}
                  {opts.map((_, i) => <option key={i} value={opts[i].token}>{optLabel(i)}{mineBy.has(opts[i].id) ? " ✓ graded" : ""}</option>)}
                </select>
              </label>
            ))}
            <button className="btn" type="submit">Compare</button>
            <span className="text-muted">{opts.length} run{opts.length === 1 ? "" : "s"} available{blind ? ", shown in random order" : ""}.</span>
          </form>}
          <div className={`grid gap-3 ${B ? "lg:grid-cols-2" : ""}`}>
            {A && <CompactRun runId={A.id} label="Model A" blind={blind} pendingVerdict={mineBy.get(A.id)?.verdict_pending} savedVerdict={mineBy.get(A.id)?.verdict} />}
            {B && <CompactRun runId={B.id} label="Model B" blind={blind} pendingVerdict={mineBy.get(B.id)?.verdict_pending} savedVerdict={mineBy.get(B.id)?.verdict} />}
          </div>
          <GradeForm key={`${A?.token}|${B?.token}|${mine.length}`} queueMode={focused && !savedPair ? (fullPanel ? "panel" : "1") : "0"} review={review} includeReference={sp.ref === "1"} taskId={task.id} blind={blind} prevHref={prevHref} nextHref={nextHref}
            back={`/grade/${encodeURIComponent(task.id)}?${pairQs({})}`}
            sides={[A && { side: "A" as const, runId: A.token, existing: forPair(A.id, B?.id) }, B && { side: "B" as const, runId: B.token, existing: forPair(B.id, A?.id) }].filter(Boolean) as never} />
        </>
      )}
    </div>
  );
}
