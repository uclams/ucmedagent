import { criticalFlag, rangePosition } from "@/lib/clinical";

/**
 * Inline reference-range gauge: the normal band and where the latest value falls.
 */
export function RangeBar({ code, value, sex }: { code: string; value: number | null; sex?: string | null }) {
  if (value == null) return <span className="text-subtle text-[11px]">—</span>;
  const pos = rangePosition(code, value, sex);
  if (!pos) return <span className="text-subtle text-[11px]">—</span>;
  const f = criticalFlag(code, value, sex);
  const dotColor = f === "HH" || f === "H" ? "var(--flag-h)" : f === "LL" || f === "L" ? "var(--flag-l)" : "var(--ok)";

  return (
    <div className="relative h-3.5 w-[88px] flex items-center" title={`${code}: ${value} (normal ${pos.lo ?? "≤"}–${pos.hi ?? ""})`}>
      <div className="h-1 w-full rounded-full bg-[var(--rule)] relative overflow-hidden">
        <div
          className="absolute top-0 bottom-0 rounded-full"
          style={{
            left: `${pos.loPct}%`,
            width: `${Math.max(8, pos.hiPct - pos.loPct)}%`,
            background: "color-mix(in srgb, var(--ok) 35%, transparent)",
          }}
        />
      </div>
      <span
        className="absolute h-2 w-2 -translate-x-1/2 rounded-full ring-2 ring-[var(--panel)]"
        style={{ left: `${pos.pct}%`, background: dotColor }}
      />
    </div>
  );
}
