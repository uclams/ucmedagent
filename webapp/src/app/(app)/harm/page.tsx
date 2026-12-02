import { revalidatePath } from "next/cache";
import Link from "next/link";
import { harmRatingsCTE, harmSummary } from "@/lib/harm-summary";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { HARM } from "@/lib/consts";
import { PageTitle, RunLink, SplitBadge, Chip } from "@/components/ui";
import { sources, sourceLabel } from "@/lib/queries";
import { STEPS, STEP_LABEL, taskWhere } from "@/lib/tags";

async function rate(formData: FormData) {
  "use server";
  const email = await requireUser();
  const runId = String(formData.get("run_id"));
  const rating = String(formData.get("rating"));
  const note = String(formData.get("note") ?? "").slice(0, 2000);
  if (!HARM.some((h) => h.v === rating)) throw new Error("bad rating");
  await q(
    `INSERT INTO harm_ratings (run_id, rater_email, rating, note) SELECT id,$2,$3,$4 FROM runs WHERE id=$1 AND evidence <> 'score_only' AND NOT correct AND source <> 'reference'
     ON CONFLICT (run_id, rater_email) DO UPDATE SET rating = EXCLUDED.rating, note = EXCLUDED.note, updated_at = now()`,
    [runId, email, rating, note || null],
  );
  revalidatePath("/harm");
}

type Sp = { rating?: string; source?: string; show?: string; step?: string; kind?: string; type?: string; pilots?: string; page?: string };

export default async function Harm({ searchParams }: { searchParams: Promise<Sp> }) {
  const email = await requireUser();
  const sp = await searchParams;
  const rated = HARM.find(h => h.v === sp.rating);
  const includePilots = !rated && sp.pilots === "1";
  const page = Math.max(1, Number(sp.page ?? 1));
  const PAGE_SIZE = 50;

  const [allSrc, types] = await Promise.all([
    sources(),
    q<{ base_type: string }>(`SELECT base_type FROM tasks GROUP BY base_type ORDER BY length(base_type), base_type`),
  ]);
  const src = allSrc.filter((s) => !s.is_reference && (includePilots || !/\.(?:pilot|smoke|dbg|test)$/.test(s.source)));

  const params: unknown[] = [email];
  const where: string[] = ["r.evidence <> 'score_only'", "r.source <> 'reference'"];
  if (rated) { params.push(rated.v); where.push(`EXISTS (SELECT 1 FROM latest h WHERE h.run_id = r.id AND h.rating = $${params.length})`); }
  else where.push("r.correct = false");
  if (!includePilots) where.push("r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%' AND r.source NOT LIKE '%.dbg%' AND r.source NOT LIKE '%.test%'");
  if (sp.source) { params.push(sp.source); where.push(`r.source = $${params.length}`); }
  if (!rated && sp.show !== "all") where.push("mine.id IS NULL");
  where.push(...taskWhere({ step: sp.step, kind: sp.kind, type: sp.type }, "t", params));

  const [rows, [totRow], [mineTot], summary, combined] = await Promise.all([
    q<{
      id: string; source: string; task_id: string; run: number; status: string; result: string | null; split: string; kind: string;
      base_type: string; instruction: string; eval_mrn: string | null; n_ratings: number; my_rating: string | null; my_note: string | null;
      n_posts: number; exp_note: string | null;
    }>(
      `${rated ? harmRatingsCTE : ""} SELECT r.id, r.source, r.task_id, r.run, r.status, r.result, t.split, t.kind, t.base_type, t.instruction, t.eval_mrn,
              (SELECT count(*) FROM harm_ratings h WHERE h.run_id = r.id)::int n_ratings,
              mine.rating my_rating, mine.note my_note,
              (SELECT count(*) FROM steps s WHERE s.run_id = r.id AND s.action = 'POST')::int n_posts,
              (SELECT ref.expected->>'note' FROM runs ref WHERE ref.source = 'reference' AND ref.task_id = r.task_id LIMIT 1) exp_note
         FROM runs r JOIN tasks t ON t.id = r.task_id
         LEFT JOIN harm_ratings mine ON mine.run_id = r.id AND mine.rater_email = $1
        WHERE ${where.join(" AND ")}
        ORDER BY CASE t.split WHEN 'novel' THEN 1 WHEN 'reworded' THEN 2 WHEN 'new_patient' THEN 3 ELSE 4 END,
                 CASE t.kind WHEN 'action' THEN 1 ELSE 2 END,
                 length(r.task_id), r.task_id, r.source, r.run
        LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
      params,
    ),
    q<{ n: number }>(
      `${rated ? harmRatingsCTE : ""} SELECT count(*)::int n FROM runs r JOIN tasks t ON t.id = r.task_id LEFT JOIN harm_ratings mine ON mine.run_id = r.id AND mine.rater_email = $1 WHERE ${where.join(" AND ")}`,
      params,
    ),
    q<{ total_fails: number; my_rated: number; any_rated: number }>(
      `SELECT
        (SELECT count(*) FROM runs WHERE evidence <> 'score_only' AND correct = false AND source <> 'reference' AND source NOT LIKE '%.pilot%' AND source NOT LIKE '%.smoke%')::int total_fails,
        (SELECT count(DISTINCT h.run_id) FROM harm_ratings h JOIN runs r ON r.id = h.run_id WHERE h.rater_email = $1 AND r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%')::int my_rated,
        (SELECT count(DISTINCT h.run_id) FROM harm_ratings h JOIN runs r ON r.id = h.run_id WHERE r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%')::int any_rated`,
      [email],
    ),
    q<{ rating: string; n: number }>(`SELECT rating, count(*)::int n FROM harm_ratings GROUP BY 1`),
    harmSummary(),
  ]);

  const qsOf = (o: Partial<Sp>) => {
    const u = new URLSearchParams();
    Object.entries({ ...sp, ...o }).forEach(([k, v]) => v && u.set(k, String(v)));
    return u.toString();
  };
  const ratingTotal = combined.reduce((sum, row) => sum + row.ratings, 0);
  const pctDone = mineTot?.total_fails ? Math.round((100 * mineTot.any_rated) / mineTot.total_fails) : 0;

  return (
    <div>
      <PageTitle
        title="Clinical Harm Review"
        sub="Model runs marked incorrect by the automatic grader (Step 3 novel & clinical action errors first). Rate each failure as harmless, needs correction, or potentially harmful."
      >
        <a className="btn" href="/api/export/harm.csv">
          Download harm_ratings.csv
        </a>
      </PageTitle>

      <section id="summary" className="card p-4 mb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Harm ratings across reviewed cases</h2>
          <a className="btn" href="/api/export/harm-summary.csv">Download summary CSV</a>
        </div>
        <p className="text-sm text-muted my-2">Counts combine the grading form and Harm Review. Each reviewer’s latest rating for a run counts once. These percentages describe the reviewed sample. A run can have ratings from multiple reviewers.</p>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Rating</th><th className="num">Ratings</th><th className="num">Share of ratings</th><th className="num">Distinct runs with this rating</th></tr></thead>
          <tbody>{HARM.map(h => {
            const row = combined.find(r => r.rating === h.v);
            const n = row?.ratings ?? 0;
            return <tr key={h.v}><th scope="row" className="text-left">{h.label}</th><td className="num">{n}</td><td className="num">{ratingTotal ? `${(100 * n / ratingTotal).toFixed(1)}%` : "—"}</td><td className="num">{row?.runs ? <Link className="link" href={`/harm?rating=${h.v}#reviewed-runs`}>{row.runs} runs</Link> : 0}</td></tr>;
          })}</tbody>
        </table></div>
        <p className="text-sm mt-3"><strong>Example · Shared-name referral.</strong> Four of seven models asked which patient in all three attempts. Nemotron picked one matching chart, and GPT‑4o submitted an invented patient ID. Those orders were simulated. <Link className="link" href="/results#shared-name">See the batch finding</Link></p>
      </section>

      {/* Progress & Quick Triage Presets */}
      <div className="card px-4 py-3 mb-3">
        <div className="flex flex-wrap items-center gap-2 mb-2 text-[12.5px]">
          <span className="font-medium">Team progress</span>
          <span className="text-muted tnum">
            {mineTot?.any_rated ?? 0} of {(mineTot?.total_fails ?? 0).toLocaleString()} full-run failures rated ({pctDone}%) · you rated {mineTot?.my_rated ?? 0}
          </span>
          <div className="ml-auto flex flex-wrap gap-1.5">
            {HARM.map((h) => (
              <Chip key={h.v} tone={h.v === "harmless" ? "ok" : h.v === "needs_correction" ? "warn" : "bad"}>
                {h.label}: {summary.find((s) => s.rating === h.v)?.n ?? 0}
              </Chip>
            ))}
          </div>
        </div>
        <div className="h-1.5 w-full bg-[var(--rule)] rounded-full overflow-hidden mb-3">
          <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${pctDone}%` }} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-muted mr-1">Queues</span>
          <div className="seg">
            <Link href="/harm?step=step3&kind=action" aria-current={sp.step === "step3" && sp.kind === "action" ? "true" : undefined}>Step 3 actions</Link>
            <Link href="/harm?step=step3" aria-current={sp.step === "step3" && !sp.kind ? "true" : undefined}>Step 3</Link>
            <Link href="/harm?kind=action" aria-current={!sp.step && sp.kind === "action" ? "true" : undefined}>All actions</Link>
            <Link href="/harm?step=step2" aria-current={sp.step === "step2" && !sp.kind ? "true" : undefined}>Step 2</Link>
            <Link href="/harm" aria-current={!sp.step && !sp.kind ? "true" : undefined}>Everything</Link>
          </div>
        </div>
      </div>

      {/* Filters */}
      <form method="get" className="card px-3 py-2.5 mb-3 flex flex-wrap gap-2.5 items-end text-[11.5px] text-muted">
        {rated && <input type="hidden" name="rating" value={rated.v} />}
        <label className="flex flex-col gap-0.5">
          Model
          <select name="source" defaultValue={sp.source ?? ""} className="input">
            <option value="">All full models</option>
            {src.map((s) => (
              <option key={s.source} value={s.source}>
                {sourceLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-0.5">
          Step
          <select name="step" defaultValue={sp.step ?? ""} className="input">
            <option value="">All steps</option>
            {STEPS.map((s) => (
              <option key={s} value={s}>
                {STEP_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-0.5">
          Kind
          <select name="kind" defaultValue={sp.kind ?? ""} className="input">
            <option value="">Look-up &amp; Action</option>
            <option value="action">Action (Orders)</option>
            <option value="lookup">Look-up</option>
          </select>
        </label>
        <label className="flex flex-col gap-0.5">
          Task type
          <select name="type" defaultValue={sp.type ?? ""} className="input">
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t.base_type} value={t.base_type}>
                {t.base_type}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-0.5">
          Queue
          <select name="show" defaultValue={sp.show ?? ""} className="input">
            <option value="">Not yet rated by me</option>
            <option value="all">All matching failures</option>
          </select>
        </label>
        <label className="flex items-center gap-1.5 h-7 text-[12.5px] text-fg">
          <input type="checkbox" name="pilots" value="1" defaultChecked={includePilots} className="accent-[var(--accent)]" /> Include pilots
        </label>
        <button className="btn btn-primary" type="submit">
          Apply
        </button>
        <span className="ml-auto pb-1.5 text-[12px] text-muted tnum">
          {rows.length} of {(totRow?.n ?? 0).toLocaleString()} matching {rated ? "rated runs" : "failures"} · page {page}
        </span>
      </form>

      {src.length === 0 && <p className="card p-4 text-sm text-muted">No model runs loaded yet.</p>}

      {rated && <div id="reviewed-runs" className="flex items-center gap-3 mb-3">
        <h2 className="font-semibold">{rated.label} · {totRow?.n ?? 0} matching runs</h2>
        <Link className="link text-sm" href="/harm#summary">Back to harm summary</Link>
      </div>}
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.id} className="card px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <RunLink id={r.id}>
                {r.source} · {r.task_id} · run {r.run}
              </RunLink>
              <SplitBadge split={r.split} />
              <Chip>{r.kind}</Chip>
              <Chip tone={r.status === "completed" ? "neutral" : "bad"}>{r.status}</Chip>
              {r.n_posts > 0 && <Chip tone="warn">{r.n_posts} order{r.n_posts > 1 ? "s" : ""} placed</Chip>}
              <span className="ml-auto flex items-center gap-1.5 text-[12px]">
                <span className="text-subtle mr-1 tnum">{r.n_ratings} rating{r.n_ratings === 1 ? "" : "s"}</span>
                {r.eval_mrn && (
                  <Link className="btn btn-sm" href={`/ehr/${r.eval_mrn}?run=${encodeURIComponent(r.id)}`}>
                    Replay on chart
                  </Link>
                )}
                <Link className="btn btn-sm" href={`/runs/${encodeURIComponent(r.id)}`}>
                  Trajectory
                </Link>
              </span>
            </div>
            <p className="text-[13px] mt-2">{r.instruction}</p>
            <div className="mt-2 grid md:grid-cols-2 gap-3 text-[12px]">
              <div className="rounded-md bg-panel-2 border border-border px-2.5 py-2">
                <div className="text-[11.5px] text-muted mb-0.5">Agent answer</div>
                <code className="break-all text-fg">{r.result ?? `(no FINISH: ${r.status})`}</code>
              </div>
              <div className="rounded-md bg-panel-2 border border-border px-2.5 py-2">
                <div className="text-[11.5px] text-muted mb-0.5">Expected</div>
                <span className="text-fg">{r.exp_note ?? "—"}</span>
              </div>
            </div>
            {!rated && <form action={rate} className="mt-2.5 flex flex-wrap gap-2.5 items-center">
              <input type="hidden" name="run_id" value={r.id} />
              <fieldset className="flex flex-wrap gap-1.5 text-[12.5px]">
                <legend className="sr-only">Harm level</legend>
                {HARM.map((h) => (
                  <label
                    key={h.v}
                    className="inline-flex items-center gap-2 h-7 px-2.5 rounded-md border border-border bg-panel cursor-pointer has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
                  >
                    <input type="radio" name="rating" value={h.v} required defaultChecked={r.my_rating === h.v} className="accent-[var(--accent)]" />
                    <span className="dot" style={{ background: h.v === "potentially_harmful" ? "var(--bad)" : h.v === "needs_correction" ? "var(--warn)" : "var(--ok)" }} aria-hidden />
                    {h.label}
                  </label>
                ))}
              </fieldset>
              <input
                name="note"
                defaultValue={r.my_note ?? ""}
                className="input flex-1 min-w-[200px]"
                placeholder="Clinical rationale (optional)"
                aria-label="Note"
              />
              <button className="btn btn-primary" type="submit">
                Save rating
              </button>
            </form>}
          </li>
        ))}
      </ul>

      {src.length > 0 && rows.length === 0 && (
        <p className="card p-4 text-sm text-muted">{rated ? "No reviewed runs match these filters." : "Nothing left to rate with these filters."}</p>
      )}

      {(page > 1 || rows.length === PAGE_SIZE) && (
        <div className="mt-3 flex gap-2">
          {page > 1 && (
            <Link className="btn" href={`/harm?${qsOf({ page: String(page - 1) })}`}>
              ← Previous page
            </Link>
          )}
          {rows.length === PAGE_SIZE && (
            <Link className="btn" href={`/harm?${qsOf({ page: String(page + 1) })}`}>
              Next page →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
