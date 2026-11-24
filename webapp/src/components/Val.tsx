import { criticalFlag } from "@/lib/clinical";
import { bpFlag, range, rangeText, VITAL_SOURCE } from "@/lib/refranges";

export function Val({ code, num, text, sex }: { code: string | null; num: number | null; text: string | null; sex?: string | null }) {
  const f = code === "BP" ? bpFlag(text) : criticalFlag(code, num, sex);
  const shown = num ?? text ?? "";
  if (!f) return <>{shown}</>;
  const isHigh = f === "H" || f === "HH";
  const isCrit = f === "HH" || f === "LL";
  const r = code === "BP" ? { source: VITAL_SOURCE } : range(code, sex);
  const tip = `${isCrit ? "Critical " : ""}${isHigh ? "High" : "Low"}${code === "BP" ? " (≥140/90 or <90/60)" : ` (ref ${rangeText(code, sex)})`} · ${r?.source ?? ""}`;
  return (
    <span className={isHigh ? "flag-h" : "flag-l"} title={tip}>
      {shown}
      <span className={`ml-0.5 text-[10px] ${isCrit ? "px-1 rounded-xs bg-[#b91c1c] text-white" : ""}`}>
        {isCrit ? `!!${f}` : f}
      </span>
      <span className="sr-only">{isHigh ? " high" : " low"}</span>
    </span>
  );
}
