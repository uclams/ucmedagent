import "server-only";
import { q, withClient } from "@/lib/db";

/** Same schema as data/synthetic/cohort.json (scripts/synth_patients.py). */
export type SynRecord = {
  mrn: string; given: string; family: string; sex: "female" | "male"; dob: string; race: string; abnormal: boolean; purpose: string;
  labs: [string, string, number][]; vitals: [string, string, string][]; conditions: [string, string, string][];
  meds: [string, string, string, number, string, string][]; procedures: [string, string, string][]; social: [string, string, string][];
};

export const RACES = ["white", "black", "asian"] as const;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function isEditable(mrn: string): Promise<boolean> {
  const [r] = await q<{ ok: boolean }>(
    `SELECT (p.synthetic AND sc.mrn IS NOT NULL) ok FROM patients p LEFT JOIN synthetic_cohort sc ON sc.mrn = p.mrn WHERE p.mrn = $1`, [mrn]);
  return !!r?.ok && /^S9\d{6}$/.test(mrn);
}

export async function getRecord(mrn: string): Promise<SynRecord | null> {
  const [r] = await q<{ record: SynRecord }>(`SELECT record FROM synthetic_cohort WHERE mrn = $1`, [mrn]);
  return r?.record ?? null;
}

export function validate(mrn: string, r: unknown): { rec?: SynRecord; errors: string[] } {
  const e: string[] = [];
  const o = r as Record<string, unknown>;
  if (!o || typeof o !== "object") return { errors: ["record must be an object"] };
  if (o.mrn !== mrn) e.push("mrn cannot be changed");
  for (const k of ["given", "family", "purpose"]) if (typeof o[k] !== "string") e.push(`${k} must be text`);
  if (o.sex !== "female" && o.sex !== "male") e.push("sex must be female or male");
  if (typeof o.dob !== "string" || !DATE.test(o.dob)) e.push("dob must be YYYY-MM-DD");
  if (!RACES.includes(o.race as (typeof RACES)[number])) e.push(`race must be one of ${RACES.join(", ")}`);
  if (typeof o.abnormal !== "boolean") e.push("abnormal must be true/false");
  const arr = (k: string, shape: ("s" | "t" | "n")[], label: string) => {
    const v = o[k];
    if (!Array.isArray(v)) { e.push(`${k} must be a list`); return; }
    v.forEach((row, i) => {
      if (!Array.isArray(row) || row.length !== shape.length) { e.push(`${label} row ${i + 1}: expected ${shape.length} fields`); return; }
      shape.forEach((s, j) => {
        const x = row[j];
        if (s === "n" && (typeof x !== "number" || !Number.isFinite(x))) e.push(`${label} row ${i + 1}: field ${j + 1} must be a number`);
        if (s === "s" && (typeof x !== "string" || !x.trim())) e.push(`${label} row ${i + 1}: field ${j + 1} is required`);
        if (s === "t" && (typeof x !== "string" || !ISO.test(x))) e.push(`${label} row ${i + 1}: time must be ISO like 2023-11-13T05:00:00+00:00`);
      });
    });
  };
  arr("labs", ["s", "t", "n"], "Lab");
  arr("vitals", ["s", "t", "s"], "Vital");
  arr("conditions", ["s", "s", "t"], "Problem");
  arr("meds", ["s", "s", "s", "n", "s", "t"], "Medication");
  arr("procedures", ["s", "s", "t"], "Procedure/admission");
  arr("social", ["s", "t", "s"], "Social");
  if (e.length) return { errors: e };
  const keep = ["mrn", "given", "family", "sex", "dob", "race", "abnormal", "purpose", "labs", "vitals", "conditions", "meds", "procedures", "social"];
  return { rec: Object.fromEntries(keep.map((k) => [k, o[k]])) as SynRecord, errors: [] };
}

export function summarize(before: SynRecord | null, after: SynRecord): string {
  if (!before) return "created";
  const parts: string[] = [];
  for (const k of ["given", "family", "sex", "dob", "race", "abnormal", "purpose"] as const)
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) parts.push(`${k}: ${JSON.stringify(before[k])} → ${JSON.stringify(after[k])}`);
  for (const k of ["labs", "vitals", "conditions", "meds", "procedures", "social"] as const) {
    const b = new Set((before[k] ?? []).map((x) => JSON.stringify(x))), a = new Set((after[k] ?? []).map((x) => JSON.stringify(x)));
    const add = [...a].filter((x) => !b.has(x)), del = [...b].filter((x) => !a.has(x));
    if (add.length) parts.push(`${k} +${add.length}: ${add.slice(0, 3).join("; ")}`);
    if (del.length) parts.push(`${k} −${del.length}: ${del.slice(0, 3).join("; ")}`);
  }
  return parts.join(" | ") || "no changes";
}

// ---- Faithful mirror of scripts/synth_patients.py resources() + export_web.py compact(), for Workers (no FHIR) ----
const UNITS: Record<string, string> = { MG: "mg/dL", K: "mmol/L", NA: "mmol/L", CL: "mmol/L", CO2: "mmol/L", AG: "mmol/L", CA: "mg/dL", ALB: "g/dL",
  GLU: "mg/dL", CR: "mg/dL", BUN: "mg/dL", HGB: "g/dL", HCT: "%", PLT: "K/uL", WBC: "K/uL", A1C: "%", HCG: "mIU/mL", INR: "",
  ALT: "U/L", AST: "U/L", ALKP: "U/L", TBIL: "mg/dL", CHOL: "mg/dL", HDL: "mg/dL", LDL: "mg/dL", PSA: "ng/mL",
  PHOS: "mg/dL", DBIL: "mg/dL", TP: "g/dL", PT: "s", MCV: "fL", RBC: "M/uL", FERRITIN: "ng/mL", LABFE: "ug/dL", TIBC: "ug/dL",
  LABTRFS: "%", RETIC: "%", B12: "pg/mL", FOLATE: "ng/mL", TNI: "ng/mL", EGFR: "mL/min/1.73m2", GLUF: "mg/dL", OGTT2H: "mg/dL" };

function pyJson(v: unknown): string { // json.dumps default separators
  if (Array.isArray(v)) return `[${v.map(pyJson).join(", ")}]`;
  if (v && typeof v === "object") return `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${pyJson(x)}`).join(", ")}}`;
  return JSON.stringify(v);
}

type Row = [string, string, string, string | null, string | null, string | null, number | null, string | null, string | null, string | null, string | null];
export function chartRows(p: SynRecord): Row[] {
  const m = p.mrn, out: Row[] = [];
  let n = 0;
  const oid = () => `syn-${m}-o${String(++n).padStart(3, "0")}`;
  for (const [code, t, v] of p.labs) out.push(["Observation", oid(), m, code, code, t, v, null, UNITS[code] ?? "", "laboratory", "final"]);
  const vit = p.vitals.some((v) => v[0] === "BP") ? p.vitals
    : [...p.vitals, ["BP", "2023-11-12T08:00:00+00:00", "128/76"], ["BP", "2023-11-13T04:00:00+00:00", "131/79"]] as [string, string, string][];
  for (const [code, t, v] of vit) { const num = Number(v); out.push(["Observation", oid(), m, code, code, t, v.trim() !== "" && Number.isFinite(num) ? num : null, v, null, "vital-signs", null]); }
  for (const [code, t, v] of p.social) out.push(["Observation", oid(), m, code, "Smoking status", t, null, v, null, "social-history", "final"]);
  p.conditions.forEach(([icd, disp, t], i) => out.push(["Condition", `syn-${m}-c${String(i + 1).padStart(2, "0")}`, m, icd, disp, t, null, null, null, null, null]));
  p.meds.forEach(([txt, freq, route, dose, unit, t], i) => {
    const di = { timing: { code: { text: freq } }, route: { text: route }, doseAndRate: [{ doseQuantity: { value: dose, unit } }] };
    out.push(["MedicationRequest", `syn-${m}-m${String(i + 1).padStart(2, "0")}`, m, txt, txt, t, null, pyJson(di).slice(0, 300), null, null, "active"]);
  });
  p.procedures.forEach(([code, disp, t], i) => out.push(["Procedure", `syn-${m}-p${String(i + 1).padStart(2, "0")}`, m, code, disp, t, null, null, null, null, "completed"]));
  return out;
}

export async function saveDbOnly(rec: SynRecord) {
  await withClient(async (c) => {
    await c.query("BEGIN");
    try {
      await c.query(`DELETE FROM chart_rows WHERE mrn = $1`, [rec.mrn]);
      for (const r of chartRows(rec)) await c.query(`INSERT INTO chart_rows (resource,fhir_id,mrn,code,display,time,value_num,value_text,unit,category,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, r);
      await c.query(`UPDATE patients SET has_data = true WHERE mrn = $1`, [rec.mrn]);
      await c.query(`SELECT mab_refresh_summary($1)`, [rec.mrn]);
      await c.query("COMMIT");
    } catch (e) { await c.query("ROLLBACK"); throw e; }
  });
}

export async function upsertCohort(rec: SynRecord, editor: string) {
  const race = { white: "White", black: "Black or African American", asian: "Asian" }[rec.race] ?? rec.race;
  await q(`INSERT INTO synthetic_cohort (mrn, record, abnormal, purpose, updated_at, updated_by) VALUES ($1,$2,$3,$4,now(),$5)
           ON CONFLICT (mrn) DO UPDATE SET record=EXCLUDED.record, abnormal=EXCLUDED.abnormal, purpose=EXCLUDED.purpose, updated_at=now(), updated_by=EXCLUDED.updated_by`,
    [rec.mrn, JSON.stringify(rec), rec.abnormal, rec.purpose, editor]);
  await q(`UPDATE patients SET given=$2, family=$3, gender=$4, birth_date=$5, race=$6 WHERE mrn=$1`, [rec.mrn, rec.given, rec.family, rec.sex, rec.dob, race]);
}
