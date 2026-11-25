import "server-only";
import { q } from "@/lib/db";
import { ageOn } from "@/lib/consts";
import { abnormalCodes } from "@/lib/refranges";

export const DIR_LABS = ["K", "NA", "CR", "MG", "GLU", "HGB", "ALT", "A1C"] as const;

export type DirRow = {
  mrn: string; given: string; family: string; birth_date: string; gender: string; race: string | null;
  synthetic: boolean; used: boolean; has_data: boolean;
  n_labs: number; n_vitals: number; n_problems: number; n_meds: number; n_procs: number;
  latest: Record<string, [number, string]>; latest24: Record<string, number>; codes: string[];
  sc_abnormal: boolean | null; purpose: string | null; tasks: { id: string; split: string }[] | null;
  // derived
  age: number | null; abnormal: boolean; abnormal_codes: string[]; abnormal_basis: string;
};

export type DirFilters = { qs?: string; kind?: string; use?: string; sex?: string; abnormal?: string; code?: string; split?: string; data?: string; sort?: string; dir?: string };

export async function directory(f: DirFilters): Promise<DirRow[]> {
  return filterDirectory(await directoryRows(), f);
}

/** Every patient with derived fields (age, abnormal status); filter with filterDirectory. */
export async function directoryRows(): Promise<DirRow[]> {
  const rows = await q<DirRow>(
    `SELECT p.mrn, p.given, p.family, p.birth_date::text, p.gender, p.race, p.synthetic, p.used, p.has_data,
            COALESCE(s.n_labs,0) n_labs, COALESCE(s.n_vitals,0) n_vitals, COALESCE(s.n_problems,0) n_problems,
            COALESCE(s.n_meds,0) n_meds, COALESCE(s.n_procs,0) n_procs,
            COALESCE(s.latest,'{}') latest, COALESCE(s.latest24,'{}') latest24, COALESCE(s.codes,'{}') codes,
            sc.abnormal sc_abnormal, sc.purpose,
            (SELECT json_agg(json_build_object('id', t.id, 'split', t.split) ORDER BY t.split, t.id)
               FROM tasks t WHERE t.eval_mrn = p.mrn OR (jsonb_typeof(t.sol) = 'array' AND t.sol ? p.mrn)) tasks
       FROM patients p LEFT JOIN patient_summary s ON s.mrn = p.mrn LEFT JOIN synthetic_cohort sc ON sc.mrn = p.mrn`);
  for (const r of rows) {
    r.age = ageOn(r.birth_date);
    if (r.synthetic) {
      r.abnormal = !!r.sc_abnormal;
      r.abnormal_codes = abnormalCodes(Object.fromEntries(Object.entries(r.latest).map(([c, v]) => [c, v[0]])), r.gender);
      r.abnormal_basis = "cohort design (cohort.json)";
    } else {
      r.abnormal_codes = abnormalCodes(r.latest24, r.gender);
      r.abnormal = r.abnormal_codes.length > 0;
      r.abnormal_basis = "latest lab in last 24h outside NBME range";
    }
  }
  return rows;
}

export function filterDirectory(rows: DirRow[], f: DirFilters): DirRow[] {
  const qs = f.qs?.trim().toLowerCase();
  const code = f.code?.trim().toLowerCase();
  let out = rows.filter((r) =>
    (!qs || r.mrn.toLowerCase().includes(qs) || `${r.given} ${r.family}`.toLowerCase().includes(qs) || (r.purpose ?? "").toLowerCase().includes(qs)) &&
    (!f.kind || (f.kind === "synthetic" ? r.synthetic : !r.synthetic)) &&
    (!f.use || (f.use === "used" ? r.used : !r.used)) &&
    (!f.sex || r.gender === f.sex) &&
    (!f.abnormal || (f.abnormal === "abnormal" ? r.abnormal : !r.abnormal)) &&
    (!f.data || r.has_data) &&
    (!code || r.codes.some((c) => c.toLowerCase() === code) || r.codes.some((c) => c.toLowerCase().startsWith(code))) &&
    (!f.split || (r.tasks ?? []).some((t) => t.split === f.split)),
  );
  const key = f.sort ?? "default";
  const sign = f.dir === "desc" ? -1 : 1;
  const val = (r: DirRow): string | number => {
    switch (key) {
      case "mrn": return r.mrn;
      case "name": return `${r.family} ${r.given}`.toLowerCase();
      case "age": return r.age ?? -1;
      case "labs": return r.n_labs;
      case "vitals": return r.n_vitals;
      case "problems": return r.n_problems;
      case "meds": return r.n_meds;
      case "procs": return r.n_procs;
      case "tasks": return r.tasks?.length ?? 0;
      case "status": return r.abnormal ? 1 : 0;
      default: return `${r.synthetic ? 0 : 1}${r.has_data ? 0 : 1}${r.mrn}`;
    }
  };
  out = out.sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sign; });
  return out;
}
