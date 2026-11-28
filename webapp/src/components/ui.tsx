import Link from "next/link";
import { SPLIT_LABEL } from "@/lib/consts";

export function ScoreOnlyNotice() {
  return <p className="rounded-md border border-rule bg-panel-2 p-3 text-sm"><strong>Score only.</strong> The source trajectory is withheld. The final answer, actions and orders are unavailable in this workspace.</p>;
}

export function AutomaticGrade({ ok }: { ok: boolean | null | undefined }) {
  if (ok === null || ok === undefined) return <span className="text-muted">Automatic grade unavailable</span>;
  return ok ? (
    <span className="badge badge-ok">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Automatic grade · Correct
    </span>
  ) : (
    <span className="badge badge-bad">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
      </svg>
      Automatic grade · Incorrect
    </span>
  );
}

export function SplitBadge({ split }: { split: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap">
      <span className="dot" style={{ background: `var(--split-${split}, var(--muted))` }} aria-hidden />
      {SPLIT_LABEL[split] ?? split}
    </span>
  );
}

type Tone = "neutral" | "ok" | "bad" | "warn" | "accent" | "synthetic";

export function Chip({ children, tone = "neutral", title }: { children: React.ReactNode; tone?: Tone; title?: string }) {
  return (
    <span className={`badge badge-${tone}`} title={title}>
      {children}
    </span>
  );
}

export function ActionBadge({ action }: { action: string | null }) {
  const tone: Tone = action === "GET" ? "accent" : action === "POST" ? "warn" : action === "FINISH" ? "ok" : "bad";
  return <Chip tone={tone}>{action ?? "?"}</Chip>;
}

/** Page header: title, one-line description, actions on the right. */
export function PageTitle({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div className="min-w-0">
        <h1 className="text-[18px] font-semibold tracking-tight text-fg">{title}</h1>
        {sub && <p className="text-[12.5px] text-muted mt-0.5 max-w-3xl">{sub}</p>}
      </div>
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
export const PageHeader = PageTitle;

/** Card with an optional header row (title on the left, actions on the right). */
export function Section({
  title,
  actions,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`card overflow-hidden ${className}`}>
      {(title || actions) && (
        <div className="section-h">
          <div className="min-w-0 truncate">{title}</div>
          {actions && <div className="ml-auto flex items-center gap-2 text-[12px] font-normal">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-4 text-[12.5px] text-muted">{children}</p>;
}

export function RunLink({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <Link className="link" href={`/runs/${encodeURIComponent(id)}`}>
      {children}
    </Link>
  );
}

export function Sparkline({ points, width = 160, height = 36, label }: { points: { t: number; v: number }[]; width?: number; height?: number; label?: string }) {
  if (points.length < 2) return <span className="text-subtle text-xs">—</span>;
  const xs = points.map((p) => p.t),
    ys = points.map((p) => p.v);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const sx = (x: number) => (x1 === x0 ? width / 2 : ((x - x0) / (x1 - x0)) * (width - 6) + 3);
  const sy = (y: number) => (y1 === y0 ? height / 2 : height - 3 - ((y - y0) / (y1 - y0)) * (height - 6));
  const d = points.map((p, i) => `${i ? "L" : "M"}${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <svg width={width} height={height} role="img" aria-label={label ?? "trend"}>
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={sx(last.t)} cy={sy(last.v)} r={2.5} fill="var(--accent)" />
    </svg>
  );
}
