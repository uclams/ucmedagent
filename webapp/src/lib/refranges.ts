import NBME from "@/data/reference_ranges.json";

/**
 * Lab reference ranges: ucla/reference_ranges.json (NBME Laboratory Reference Values), copied into the bundle by
 * scripts/sync-data.mjs. Keys may be sex-specific (HGB_MALE / HGB_FEMALE) or one-sided (A1C_MAX, GLU_RANDOM_MAX).
 * Vital signs are not covered by NBME; they use common adult bedside thresholds, labelled separately.
 */
type Range = [number | null, number | null, string?];
const raw = NBME as unknown as Record<string, unknown>;
export const LAB_SOURCE = String(raw._source ?? "NBME Laboratory Reference Values");
export const VITAL_SOURCE = "Common adult vital-sign thresholds (not NBME)";

const VITALS: Record<string, Range> = {
  SpO2: [92, null, "%"], "Heart Rate": [60, 100, "bpm"], "Resp Rate": [12, 20, "/min"], Temp: [96.8, 100.4, "°F"],
};

function lab(code: string, sex?: string | null): Range | null {
  const sx = sex === "female" ? "FEMALE" : sex === "male" ? "MALE" : null;
  if (sx && Array.isArray(raw[`${code}_${sx}`])) return raw[`${code}_${sx}`] as Range;
  if (Array.isArray(raw[code])) return raw[code] as Range;
  if (code === "GLU") {
    const f = raw.GLU_FASTING as Range | undefined, r = raw.GLU_RANDOM_MAX as Range | undefined;
    return [f?.[0] ?? null, r?.[1] ?? null, "mg/dL"]; // low: fasting floor; high: random max
  }
  for (const k of [`${code}_MAX`, `${code}_DESIRABLE_MAX`]) if (Array.isArray(raw[k])) return raw[k] as Range;
  if (!sx && Array.isArray(raw[`${code}_MALE`])) return null; // sex-specific but sex unknown → no flag
  return null;
}

export function range(code: string | null | undefined, sex?: string | null): { lo: number | null; hi: number | null; source: string } | null {
  if (!code) return null;
  const v = VITALS[code];
  if (v) return { lo: v[0], hi: v[1], source: VITAL_SOURCE };
  const r = lab(code, sex);
  return r ? { lo: r[0], hi: r[1], source: LAB_SOURCE } : null;
}

export function rangeText(code: string | null | undefined, sex?: string | null): string {
  const r = range(code, sex);
  if (!r) return "";
  if (r.lo == null) return `≤${r.hi}`;
  if (r.hi == null) return `≥${r.lo}`;
  return `${r.lo}–${r.hi}`;
}

export function flag(code: string | null | undefined, v: number | null | undefined, sex?: string | null): "H" | "L" | null {
  if (v == null) return null;
  const r = range(code, sex);
  if (!r) return null;
  return r.hi != null && v > r.hi ? "H" : r.lo != null && v < r.lo ? "L" : null;
}

export function bpFlag(text: string | null | undefined): "H" | "L" | null {
  const m = text?.match(/(\d+)\s*\/\s*(\d+)/);
  if (!m) return null;
  const [s, d] = [Number(m[1]), Number(m[2])];
  return s >= 140 || d >= 90 ? "H" : s < 90 || d < 60 ? "L" : null;
}

/** Codes flagged among latest values (for the directory's normal/abnormal column). */
export function abnormalCodes(latest: Record<string, number | null>, sex?: string | null): string[] {
  return Object.entries(latest).filter(([c, v]) => flag(c, v, sex)).map(([c]) => c);
}
