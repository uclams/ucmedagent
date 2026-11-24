import Link from "next/link";
import { SPLIT_LABEL } from "@/lib/consts";

export function Verdict({ ok }: { ok: boolean | null | undefined }) {
  if (ok === null || ok === undefined) return <span className="text-muted">—</span>;
  return ok ? (
    <span className="inline-flex items-center gap-1 rounded-sm bg-ok-soft border border-emerald-300 dark:border-emerald-800 text-ok px-2 py-0.5 text-[11px] font-bold">
      ✓ correct
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-sm bg-bad-soft border border-red-300 dark:border-red-800 text-bad px-2 py-0.5 text-[11px] font-bold">
      ✗ incorrect
    </span>
  );
}

export function SplitBadge({ split }: { split: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
      <span className="h-2 w-2 rounded-full" style={{ background: `var(--split-${split}, var(--muted))` }} aria-hidden />
      {SPLIT_LABEL[split] ?? split}
    </span>
  );
}

export function Chip({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "ok" | "bad" | "warn" | "accent" }) {
  const cls = {
    neutral: "bg-panel-2 text-fg border border-border",
    ok: "bg-ok-soft text-ok border border-emerald-300 dark:border-emerald-800",
    bad: "bg-bad-soft text-bad border border-red-300 dark:border-red-800",
    warn: "bg-warn-soft text-warn border border-amber-300 dark:border-amber-800",
    accent: "bg-panel text-[#0f3b75] dark:text-[#90bdff] border border-[#0f3b75]/40 dark:border-[#6ea8fe]/50",
  }[tone];
  return <span className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-[11px] font-semibold ${cls}`}>{children}</span>;
}

export function ActionBadge({ action }: { action: string | null }) {
  const tone = action === "GET" ? "accent" : action === "POST" ? "warn" : action === "FINISH" ? "ok" : "bad";
  return <Chip tone={tone}>{action ?? "?"}</Chip>;
}

export function PageTitle({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end gap-3">
      <div>
        <h1 className="text-[17px] font-bold tracking-tight text-fg">{title}</h1>
        {sub && <p className="text-[12px] text-muted mt-0.5 max-w-3xl">{sub}</p>}
      </div>
      <div className="ml-auto flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function RunLink({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <Link className="link" href={`/runs/${encodeURIComponent(id)}`}>
      {children}
    </Link>
  );
}

export function Sparkline({ points, width = 160, height = 36, label }: { points: { t: number; v: number }[]; width?: number; height?: number; label?: string }) {
  if (points.length < 2) return <span className="text-muted text-xs">—</span>;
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
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={1.75} />
      <circle cx={sx(last.t)} cy={sy(last.v)} r={2.8} fill="var(--accent)" />
    </svg>
  );
}
