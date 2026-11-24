import { criticalFlag, rangePosition } from "@/lib/clinical";

/**
 * Epic-style inline reference range bar: shows the green normal reference band
 * and the patient's current lab value plotted accurately along the axis.
 */
export function RangeBar({ code, value, sex }: { code: string; value: number | null; sex?: string | null }) {
  if (value == null) return <span className="text-muted text-[10px]">—</span>;
  const pos = rangePosition(code, value, sex);
  if (!pos) return <span className="text-muted text-[10px]">—</span>;
  const f = criticalFlag(code, value, sex);
  const dotColor =
    f === "HH" || f === "H" ? "#c00000" : f === "LL" || f === "L" ? "#0047b3" : "#15803d";

  return (
    <div className="relative h-3.5 w-[92px] flex items-center" title={`${code}: ${value} (normal ${pos.lo ?? "≤"}–${pos.hi ?? ""})`}>
      <div className="h-[5px] w-full rounded-full bg-[var(--rule)] relative overflow-hidden">
        <div
          className="absolute top-0 bottom-0 rounded-full"
          style={{
            left: `${pos.loPct}%`,
            width: `${Math.max(8, pos.hiPct - pos.loPct)}%`,
            background: "color-mix(in srgb, var(--ok) 32%, transparent)",
          }}
        />
      </div>
      <span
        className="absolute h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-white shadow-xs"
        style={{ left: `${pos.pct}%`, background: dotColor }}
      />
    </div>
  );
}
