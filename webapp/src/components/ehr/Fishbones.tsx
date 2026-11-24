import type { LatestLab } from "@/lib/clinical";
import { rangeText } from "@/lib/refranges";

/**
 * Classic inpatient medicine SVG Fishbone diagrams (Chem-7 / BMP and CBC).
 * Values are populated strictly from the patient's latest FHIR lab observations.
 */
function toneClass(f: LatestLab["flag"] | undefined): string {
  if (f === "HH" || f === "H") return "fill-[#b91c1c] dark:fill-[#ff8080] font-bold";
  if (f === "LL" || f === "L") return "fill-[#1d4ed8] dark:fill-[#7fb2ff] font-bold";
  return "fill-[var(--fg)] font-semibold";
}

function fmtCell(l: LatestLab | undefined): string {
  if (!l) return "—";
  const suf = l.flag ? ` ${l.flag}` : "";
  return `${l.v}${suf}`;
}

export function BmpFishbone({ labs, sex }: { labs: Record<string, LatestLab>; sex: string }) {
  const codes = ["NA", "K", "CL", "CO2", "BUN", "CR", "GLU"] as const;
  const any = codes.some((c) => labs[c]);
  const tip = (c: string) => {
    const l = labs[c];
    if (!l) return `${c}: none on file`;
    return `${c}: ${l.v} ${l.unit ?? ""} (ref ${rangeText(c, sex)}) · ${l.time.slice(0, 16).replace("T", " ")}`;
  };
  return (
    <div className="border border-border bg-panel rounded-sm p-2">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Chem-7 / BMP</span>
        <span className="text-[10px] text-muted">
          {labs.MG ? <>Mg <b className={labs.MG.flag === "L" ? "flag-l" : labs.MG.flag === "H" ? "flag-h" : ""}>{labs.MG.v}{labs.MG.flag ?? ""}</b></> : null}
          {labs.MG && labs.CA ? " · " : null}
          {labs.CA ? <>Ca <b className={labs.CA.flag === "L" ? "flag-l" : labs.CA.flag === "H" ? "flag-h" : ""}>{labs.CA.v}{labs.CA.flag ?? ""}</b></> : null}
        </span>
      </div>
      {!any ? (
        <div className="h-[82px] grid place-items-center text-[11px] text-muted">No BMP labs on file</div>
      ) : (
        <svg viewBox="0 0 320 82" className="w-full max-w-[320px] h-[82px]" role="img" aria-label="Basic Metabolic Panel fishbone">
          {/* Skeleton lines */}
          <line x1="12" y1="41" x2="218" y2="41" stroke="var(--border)" strokeWidth="2" />
          <line x1="78" y1="8" x2="78" y2="74" stroke="var(--border)" strokeWidth="2" />
          <line x1="148" y1="8" x2="148" y2="74" stroke="var(--border)" strokeWidth="2" />
          <line x1="218" y1="41" x2="246" y2="14" stroke="var(--border)" strokeWidth="2" />
          <line x1="218" y1="41" x2="246" y2="68" stroke="var(--border)" strokeWidth="2" />
          {/* Top row: Na | Cl | BUN */}
          <g><title>{tip("NA")}</title>
            <text x="45" y="16" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">Na</text>
            <text x="45" y="33" textAnchor="middle" className={`text-[13px] ${toneClass(labs.NA?.flag)}`}>{fmtCell(labs.NA)}</text>
          </g>
          <g><title>{tip("CL")}</title>
            <text x="113" y="16" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">Cl</text>
            <text x="113" y="33" textAnchor="middle" className={`text-[13px] ${toneClass(labs.CL?.flag)}`}>{fmtCell(labs.CL)}</text>
          </g>
          <g><title>{tip("BUN")}</title>
            <text x="183" y="16" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">BUN</text>
            <text x="183" y="33" textAnchor="middle" className={`text-[13px] ${toneClass(labs.BUN?.flag)}`}>{fmtCell(labs.BUN)}</text>
          </g>
          {/* Bottom row: K | CO2 | Cr */}
          <g><title>{tip("K")}</title>
            <text x="45" y="59" textAnchor="middle" className={`text-[13px] ${toneClass(labs.K?.flag)}`}>{fmtCell(labs.K)}</text>
            <text x="45" y="74" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">K</text>
          </g>
          <g><title>{tip("CO2")}</title>
            <text x="113" y="59" textAnchor="middle" className={`text-[13px] ${toneClass(labs.CO2?.flag)}`}>{fmtCell(labs.CO2)}</text>
            <text x="113" y="74" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">CO₂</text>
          </g>
          <g><title>{tip("CR")}</title>
            <text x="183" y="59" textAnchor="middle" className={`text-[13px] ${toneClass(labs.CR?.flag)}`}>{fmtCell(labs.CR)}</text>
            <text x="183" y="74" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">Cr</text>
          </g>
          {/* Right tail: Glucose */}
          <g><title>{tip("GLU")}</title>
            <text x="275" y="34" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">Glu</text>
            <text x="275" y="51" textAnchor="middle" className={`text-[13px] ${toneClass(labs.GLU?.flag)}`}>{fmtCell(labs.GLU)}</text>
          </g>
        </svg>
      )}
    </div>
  );
}

export function CbcFishbone({ labs, sex }: { labs: Record<string, LatestLab>; sex: string }) {
  const codes = ["WBC", "HGB", "HCT", "PLT"] as const;
  const any = codes.some((c) => labs[c]);
  const tip = (c: string) => {
    const l = labs[c];
    if (!l) return `${c}: none on file`;
    return `${c}: ${l.v} ${l.unit ?? ""} (ref ${rangeText(c, sex)}) · ${l.time.slice(0, 16).replace("T", " ")}`;
  };
  return (
    <div className="border border-border bg-panel rounded-sm p-2">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted">CBC</span>
        <span className="text-[10px] text-muted">{labs.MCV ? `MCV ${labs.MCV.v}` : sex === "female" ? "F ref" : "M ref"}</span>
      </div>
      {!any ? (
        <div className="h-[82px] grid place-items-center text-[11px] text-muted">No CBC labs on file</div>
      ) : (
        <svg viewBox="0 0 260 82" className="w-full max-w-[260px] h-[82px]" role="img" aria-label="Complete Blood Count fishbone">
          {/* Classic CBC diamond-cross skeleton */}
          <line x1="72" y1="16" x2="100" y2="41" stroke="var(--border)" strokeWidth="2" />
          <line x1="72" y1="66" x2="100" y2="41" stroke="var(--border)" strokeWidth="2" />
          <line x1="100" y1="41" x2="160" y2="41" stroke="var(--border)" strokeWidth="2" />
          <line x1="188" y1="16" x2="160" y2="41" stroke="var(--border)" strokeWidth="2" />
          <line x1="188" y1="66" x2="160" y2="41" stroke="var(--border)" strokeWidth="2" />
          {/* Left: WBC */}
          <g><title>{tip("WBC")}</title>
            <text x="42" y="34" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">WBC</text>
            <text x="42" y="51" textAnchor="middle" className={`text-[13px] ${toneClass(labs.WBC?.flag)}`}>{fmtCell(labs.WBC)}</text>
          </g>
          {/* Top center: Hgb */}
          <g><title>{tip("HGB")}</title>
            <text x="130" y="16" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">Hgb</text>
            <text x="130" y="33" textAnchor="middle" className={`text-[13px] ${toneClass(labs.HGB?.flag)}`}>{fmtCell(labs.HGB)}</text>
          </g>
          {/* Bottom center: Hct */}
          <g><title>{tip("HCT")}</title>
            <text x="130" y="59" textAnchor="middle" className={`text-[13px] ${toneClass(labs.HCT?.flag)}`}>{fmtCell(labs.HCT)}</text>
            <text x="130" y="74" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">Hct</text>
          </g>
          {/* Right: Plt */}
          <g><title>{tip("PLT")}</title>
            <text x="218" y="34" textAnchor="middle" className="fill-[var(--muted)] text-[9px]">Plt</text>
            <text x="218" y="51" textAnchor="middle" className={`text-[13px] ${toneClass(labs.PLT?.flag)}`}>{fmtCell(labs.PLT)}</text>
          </g>
        </svg>
      )}
    </div>
  );
}
