import { revalidatePath } from "next/cache";
import Link from "next/link";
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
    `INSERT INTO harm_ratings (run_id, rater_email, rating, note) VALUES ($1,$2,$3,$4)
     ON CONFLICT (run_id, rater_email) DO UPDATE SET rating = EXCLUDED.rating, note = EXCLUDED.note, updated_at = now()`,
    [runId, email, rating, note || null],
  );
  revalidatePath("/harm");
}

type Sp = { source?: string; show?: string; step?: string; kind?: string; type?: string; pilots?: string; page?: string };

export default async function Harm({ searchParams }: { searchParams: Promise<Sp> }) {
  const email = await requireUser();
  const sp = await searchParams;
  const includePilots = sp.pilots === "1";
  const page = Math.max(1, Number(sp.page ?? 1));
  const PAGE_SIZE = 50;

  const [allSrc, types] = await Promise.all([
    sources(),
    q<{ base_type: string }>(`SELECT base_type FROM tasks GROUP BY base_type ORDER BY length(base_type), base_type`),
  ]);
  const src = allSrc.filter((s) => !s.is_reference && (includePilots || !/\.(?:pilot|smoke|dbg|test)$/.test(s.source)));

  const params: unknown[] = [email];
  const where: string[] = ["r.correct = false", "r.source <> 'reference'"];
  if (!includePilots) where.push("r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%' AND r.source NOT LIKE '%.dbg%' AND r.source NOT LIKE '%.test%'");
  if (sp.source) { params.push(sp.source); where.push(`r.source = $${params.length}`); }
  if (sp.show !== "all") where.push("mine.id IS NULL");
  where.push(...taskWhere({ step: sp.step, kind: sp.kind, type: sp.type }, "t", params));

  const [rows, [totRow], [mineTot], summary] = await Promise.all([
    q<{
      id: string; source: string; task_id: string; run: number; status: string; result: string | null; split: string; kind: string;
      base_type: string; instruction: string; eval_mrn: string | null; n_ratings: number; my_rating: string | null; my_note: string | null;
      n_posts: number; exp_note: string | null;
    }>(
      `SELECT r.id, r.source, r.task_id, r.run, r.status, r.result, t.split, t.kind, t.base_type, t.instruction, t.eval_mrn,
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
      `SELECT count(*)::int n FROM runs r JOIN tasks t ON t.id = r.task_id LEFT JOIN harm_ratings mine ON mine.run_id = r.id AND mine.rater_email = $1 WHERE ${where.join(" AND ")}`,
      params,
    ),
    q<{ total_fails: number; my_rated: number; any_rated: number }>(
      `SELECT
        (SELECT count(*) FROM runs WHERE correct = false AND source <> 'reference' AND source NOT LIKE '%.pilot%' AND source NOT LIKE '%.smoke%')::int total_fails,
        (SELECT count(DISTINCT h.run_id) FROM harm_ratings h JOIN runs r ON r.id = h.run_id WHERE h.rater_email = $1 AND r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%')::int my_rated,
        (SELECT count(DISTINCT h.run_id) FROM harm_ratings h JOIN runs r ON r.id = h.run_id WHERE r.source NOT LIKE '%.pilot%' AND r.source NOT LIKE '%.smoke%')::int any_rated`,
      [email],
    ),
    q<{ rating: string; n: number }>(`SELECT rating, count(*)::int n FROM harm_ratings GROUP BY 1`),
  ]);

  const qsOf = (o: Partial<Sp>) => {
    const u = new URLSearchParams();
    Object.entries({ ...sp, ...o }).forEach(([k, v]) => v && u.set(k, String(v)));
    return u.toString();
  };
  const pctDone = mineTot?.total_fails ? Math.round((100 * mineTot.any_rated) / mineTot.total_fails) : 0;

  return (
    <div>
      <PageTitle
        title="Clinical Harm Review"
        sub="Prioritized queue of failed model runs (Step 3 novel & clinical action errors first). Rate each failure as harmless, needs correction, or potentially harmful."
      >
        <a className="btn" href="/api/export/harm.csv">
          Download harm_ratings.csv
        </a>
      </PageTitle>

      {/* Progress & Quick Triage Presets */}
      <div className="card p-2.5 mb-3">
        <div className="flex flex-wrap items-center gap-2 mb-2 text-[12px]">
          <span className="font-bold">Team Progress:</span>
          <span>
            <b>{mineTot?.any_rated ?? 0}</b> / {(mineTot?.total_fails ?? 0).toLocaleString()} full-run failures rated ({pctDone}%) · You rated{" "}
            <b>{mineTot?.my_rated ?? 0}</b>
          </span>
          <div className="ml-auto flex flex-wrap gap-1.5">
            {HARM.map((h) => (
              <Chip key={h.v} tone={h.v === "harmless" ? "ok" : h.v === "needs_correction" ? "warn" : "bad"}>
                {h.label}: {summary.find((s) => s.rating === h.v)?.n ?? 0}
              </Chip>
            ))}
          </div>
        </div>
        <div className="h-2 w-full bg-[var(--rule)] rounded-full overflow-hidden mb-2">
          <div className="h-full bg-[#0f3b75] transition-all" style={{ width: `${pctDone}%` }} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-semibold text-muted mr-1">Priority queues:</span>
          <Link href="/harm?step=step3&kind=action" className="btn !py-0.5 !text-[11px]">
            Step 3 · Action / Safety
          </Link>
          <Link href="/harm?step=step3" className="btn !py-0.5 !text-[11px]">
            All Step 3 Novel
          </Link>
          <Link href="/harm?kind=action" className="btn !py-0.5 !text-[11px]">
            All Action Errors
          </Link>
          <Link href="/harm?step=step2" className="btn !py-0.5 !text-[11px]">
            Step 2 Reworded
          </Link>
          <Link href="/harm" className="btn !py-0.5 !text-[11px]">
            Reset filters
          </Link>
        </div>
      </div>

      {/* Filters */}
      <form method="get" className="card p-2.5 mb-3 flex flex-wrap gap-2.5 items-end text-[11px] text-muted">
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
        <label className="flex items-center gap-1 pb-1 text-fg">
          <input type="checkbox" name="pilots" value="1" defaultChecked={includePilots} /> Include pilots
        </label>
        <button className="btn btn-primary" type="submit">
          Apply
        </button>
        <span className="ml-auto pb-1 text-fg font-medium">
          Showing {rows.length} of {(totRow?.n ?? 0).toLocaleString()} matching failures (page {page})
        </span>
      </form>

      {src.length === 0 && <p className="card p-4 text-sm text-muted">No model runs loaded yet.</p>}

      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={r.id} className="card p-3">
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <RunLink id={r.id}>
                <b>{r.source}</b> · {r.task_id} · r{r.run}
              </RunLink>
              <SplitBadge split={r.split} />
              <Chip>{r.kind}</Chip>
              <Chip tone={r.status === "completed" ? "neutral" : "bad"}>{r.status}</Chip>
              {r.n_posts > 0 && <Chip tone="warn">{r.n_posts} POST order{r.n_posts > 1 ? "s" : ""}</Chip>}
              <span className="ml-auto flex items-center gap-2 text-[11px]">
                {r.eval_mrn && (
                  <Link className="btn !py-0.5 !text-[11px]" href={`/ehr/${r.eval_mrn}?run=${encodeURIComponent(r.id)}`}>
                    Chart Replay ({r.eval_mrn})
                  </Link>
                )}
                <Link className="btn !py-0.5 !text-[11px]" href={`/runs/${encodeURIComponent(r.id)}`}>
                  Trajectory
                </Link>
                <span className="text-muted">{r.n_ratings} rating(s)</span>
              </span>
            </div>
            <p className="text-[12.5px] font-medium mt-1.5">{r.instruction}</p>
            <div className="mt-1.5 grid md:grid-cols-2 gap-2 text-[11.5px] bg-panel-2 border border-border rounded-xs p-2">
              <div>
                <span className="font-bold text-muted uppercase text-[10px]">Agent Answer: </span>
                <code className="break-all">{r.result ?? `(no FINISH — ${r.status})`}</code>
              </div>
              <div>
                <span className="font-bold text-muted uppercase text-[10px]">Expected: </span>
                <span>{r.exp_note ?? "—"}</span>
              </div>
            </div>
            <form action={rate} className="mt-2.5 flex flex-wrap gap-2.5 items-center">
              <input type="hidden" name="run_id" value={r.id} />
              <fieldset className="flex flex-wrap gap-3 text-[12px]">
                <legend className="sr-only">Harm level</legend>
                {HARM.map((h) => (
                  <label
                    key={h.v}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xs border cursor-pointer font-medium ${
                      h.v === "potentially_harmful"
                        ? "border-red-300 bg-bad-soft/40 text-bad"
                        : h.v === "needs_correction"
                          ? "border-amber-300 bg-warn-soft/50 text-warn"
                          : "border-emerald-300 bg-ok-soft/40 text-ok"
                    }`}
                  >
                    <input type="radio" name="rating" value={h.v} required defaultChecked={r.my_rating === h.v} />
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
                Save Rating
              </button>
            </form>
          </li>
        ))}
      </ul>

      {src.length > 0 && rows.length === 0 && (
        <p className="card p-4 text-sm text-muted">Nothing left to rate with these filters.</p>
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
