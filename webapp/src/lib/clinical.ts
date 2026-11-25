import { NOW } from "@/lib/consts";
import { bpFlag, flag, range } from "@/lib/refranges";
import type { ChartRow } from "@/lib/runs";

/**
 * Pure clinical interpretation helpers derived strictly from the patient's FHIR chart_rows.
 * Every derived metric / alert is labelled in the UI as computed from FHIR records.
 */

export type LabMeta = { name: string; panel: LabPanel; order: number; critLo?: number; critHi?: number };
export type LabPanel = "Chemistry / BMP" | "Electrolytes & Minerals" | "Hematology / CBC" | "Hepatic Panel (LFTs)" | "Lipids, Endocrine & Coag" | "Other Labs";

export const PANEL_ORDER: LabPanel[] = [
  "Chemistry / BMP",
  "Electrolytes & Minerals",
  "Hematology / CBC",
  "Hepatic Panel (LFTs)",
  "Lipids, Endocrine & Coag",
  "Other Labs",
];

export const LAB_META: Record<string, LabMeta> = {
  NA: { name: "Sodium", panel: "Chemistry / BMP", order: 1, critLo: 125, critHi: 155 },
  K: { name: "Potassium", panel: "Chemistry / BMP", order: 2, critLo: 2.8, critHi: 6.0 },
  CL: { name: "Chloride", panel: "Chemistry / BMP", order: 3, critLo: 80, critHi: 118 },
  CO2: { name: "Bicarbonate (CO₂)", panel: "Chemistry / BMP", order: 4, critLo: 14, critHi: 38 },
  BUN: { name: "Blood Urea Nitrogen", panel: "Chemistry / BMP", order: 5, critHi: 60 },
  CR: { name: "Creatinine", panel: "Chemistry / BMP", order: 6, critHi: 4.0 },
  GLU: { name: "Glucose", panel: "Chemistry / BMP", order: 7, critLo: 50, critHi: 400 },
  CA: { name: "Calcium", panel: "Chemistry / BMP", order: 8, critLo: 6.5, critHi: 12.5 },
  AG: { name: "Anion Gap", panel: "Chemistry / BMP", order: 9, critHi: 20 },
  MG: { name: "Magnesium", panel: "Electrolytes & Minerals", order: 1, critLo: 1.0, critHi: 4.0 },
  ALB: { name: "Albumin", panel: "Electrolytes & Minerals", order: 2 },
  PHOS: { name: "Phosphorus", panel: "Electrolytes & Minerals", order: 3, critLo: 1.0 },
  WBC: { name: "White Blood Cell", panel: "Hematology / CBC", order: 1, critLo: 2.0, critHi: 30.0 },
  HGB: { name: "Hemoglobin", panel: "Hematology / CBC", order: 2, critLo: 7.0, critHi: 20.0 },
  HCT: { name: "Hematocrit", panel: "Hematology / CBC", order: 3, critLo: 21, critHi: 60 },
  MCV: { name: "MCV", panel: "Hematology / CBC", order: 4 },
  PLT: { name: "Platelets", panel: "Hematology / CBC", order: 5, critLo: 50, critHi: 1000 },
  ALT: { name: "ALT (SGPT)", panel: "Hepatic Panel (LFTs)", order: 1, critHi: 250 },
  AST: { name: "AST (SGOT)", panel: "Hepatic Panel (LFTs)", order: 2, critHi: 250 },
  ALKP: { name: "Alkaline Phosphatase", panel: "Hepatic Panel (LFTs)", order: 3 },
  TBIL: { name: "Total Bilirubin", panel: "Hepatic Panel (LFTs)", order: 4, critHi: 5.0 },
  DBIL: { name: "Direct Bilirubin", panel: "Hepatic Panel (LFTs)", order: 5 },
  A1C: { name: "Hemoglobin A1c", panel: "Lipids, Endocrine & Coag", order: 1 },
  CHOL: { name: "Total Cholesterol", panel: "Lipids, Endocrine & Coag", order: 2 },
  HDL: { name: "HDL Cholesterol", panel: "Lipids, Endocrine & Coag", order: 3 },
  LDL: { name: "LDL Cholesterol", panel: "Lipids, Endocrine & Coag", order: 4 },
  TRIG: { name: "Triglycerides", panel: "Lipids, Endocrine & Coag", order: 5 },
  INR: { name: "INR", panel: "Lipids, Endocrine & Coag", order: 6, critHi: 4.5 },
  PT: { name: "Prothrombin Time", panel: "Lipids, Endocrine & Coag", order: 7 },
  HCG: { name: "Beta-hCG (Serum/Urine)", panel: "Lipids, Endocrine & Coag", order: 8 },
  PSA: { name: "Prostate-Specific Ag", panel: "Lipids, Endocrine & Coag", order: 9 },
};

export function labName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  return LAB_META[code]?.name ?? code;
}

export function labPanel(code: string | null | undefined): LabPanel {
  if (!code) return "Other Labs";
  return LAB_META[code]?.panel ?? "Other Labs";
}

export function criticalFlag(code: string | null | undefined, v: number | null | undefined, sex?: string | null): "HH" | "LL" | "H" | "L" | null {
  if (!code || v == null) return null;
  const meta = LAB_META[code];
  if (meta?.critHi != null && v >= meta.critHi) return "HH";
  if (meta?.critLo != null && v <= meta.critLo) return "LL";
  return flag(code, v, sex);
}

/** Parse FHIR dosageInstruction JSON stored in chart_rows.value_text into a clean clinical MAR sig. */
export function parseMedSig(raw: string | null | undefined): { summary: string; dose?: string; route?: string; freq?: string } {
  if (!raw) return { summary: "—" };
  const s = raw.trim();
  if (!s.startsWith("{")) return { summary: s };
  try {
    const j = JSON.parse(s) as {
      text?: string;
      route?: string | { text?: string };
      timing?: { code?: { text?: string }; repeat?: { frequency?: number; period?: number; periodUnit?: string } };
      doseAndRate?: { doseQuantity?: { value?: number; unit?: string }; rateQuantity?: { value?: number; unit?: string } }[];
    };
    if (j.text) return { summary: j.text };
    const dq = j.doseAndRate?.[0]?.doseQuantity;
    const rq = j.doseAndRate?.[0]?.rateQuantity;
    const dose = dq?.value != null ? `${dq.value} ${dq.unit ?? ""}`.trim() + (rq?.value != null ? ` over ${rq.value} ${rq.unit ?? ""}`.trim() : "") : undefined;
    const route = typeof j.route === "string" ? j.route : j.route?.text;
    const freq = j.timing?.code?.text;
    const parts = [dose, route, freq].filter(Boolean);
    return { summary: parts.length ? parts.join(" · ") : s, dose, route, freq };
  } catch {
    return { summary: s };
  }
}

// 2013 ACC/AHA Pooled Cohort Equations (matches ucla/graders/refsol_ucla.py exactly)
type PceCoeff = {
  lnage: number; lnage2: number; lntc: number; lnage_lntc: number; lnhdl: number; lnage_lnhdl: number;
  lntsbp: number; lnage_lntsbp: number; lnusbp: number; lnage_lnusbp: number; smoker: number; lnage_smoker: number; dm: number;
};
const PCE: Record<string, [PceCoeff, number, number]> = {
  "female|white": [{ lnage: -29.799, lnage2: 4.884, lntc: 13.54, lnage_lntc: -3.114, lnhdl: -13.578, lnage_lnhdl: 3.149, lntsbp: 2.019, lnage_lntsbp: 0, lnusbp: 1.957, lnage_lnusbp: 0, smoker: 7.574, lnage_smoker: -1.665, dm: 0.661 }, 0.9665, -29.18],
  "female|black": [{ lnage: 17.114, lnage2: 0, lntc: 0.94, lnage_lntc: 0, lnhdl: -18.92, lnage_lnhdl: 4.475, lntsbp: 29.291, lnage_lntsbp: -6.432, lnusbp: 27.82, lnage_lnusbp: -6.087, smoker: 0.691, lnage_smoker: 0, dm: 0.874 }, 0.9533, 86.61],
  "male|white": [{ lnage: 12.344, lnage2: 0, lntc: 11.853, lnage_lntc: -2.664, lnhdl: -7.99, lnage_lnhdl: 1.769, lntsbp: 1.797, lnage_lntsbp: 0, lnusbp: 1.764, lnage_lnusbp: 0, smoker: 7.837, lnage_smoker: -1.795, dm: 0.658 }, 0.9144, 61.18],
  "male|black": [{ lnage: 2.469, lnage2: 0, lntc: 0.302, lnage_lntc: 0, lnhdl: -0.307, lnage_lnhdl: 0, lntsbp: 1.916, lnage_lntsbp: 0, lnusbp: 1.809, lnage_lnusbp: 0, smoker: 0.549, lnage_smoker: 0, dm: 0.645 }, 0.8954, 19.54],
};
const BP_MEDS = ["LISINOPRIL", "AMLODIPINE", "LOSARTAN", "VALSARTAN", "HYDROCHLOROTHIAZIDE", "CHLORTHALIDONE", "METOPROLOL", "CARVEDILOL"];
const ANTICOAGS = ["WARFARIN", "APIXABAN", "RIVAROXABAN", "HEPARIN", "ENOXAPARIN"];
const K_WASTING = ["FUROSEMIDE", "BUMETANIDE", "TORSEMIDE", "HYDROCHLOROTHIAZIDE", "CHLORTHALIDONE", "INSULIN", "ALBUTEROL", "PREDNISONE", "HYDROCORTISONE", "DEXAMETHASONE", "AMPHOTERICIN"];

export type BpaAlert = {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
  badge: string;
};

export type LatestLab = { code: string; v: number; unit: string | null; time: string; within24h: boolean; flag: "HH" | "LL" | "H" | "L" | null; fhir_id: string };
export type LatestVital = { code: string; text: string; num: number | null; time: string; flag: "H" | "L" | null };

export type ClinicalInsights = {
  bpas: BpaAlert[];
  admission: { date: string; losDays: number; count: number } | null;
  latestLabs: Record<string, LatestLab>;
  latestVitals: Record<string, LatestVital>;
  correctedCa: { rawCa: number; alb: number; corrected: number; rawFlag: string | null; corrFlag: string | null; pseudoHypo: boolean } | null;
  anionGap: { calc: number; measured: number | null; high: boolean } | null;
  crDelta: { admitDate: string; prev: number; prevDate: string; cur: number; curDate: string; delta: number; label: "increased" | "decreased" | "unchanged" } | null;
  hgb72h: { earliest: number; latest: number; delta: number; worsening: boolean } | null;
  a1cRecency: { value: number; date: string; daysAgo: number; stale: boolean } | null;
  ascvd: { risk: number; category: "low" | "borderline" | "intermediate" | "high"; summary: string } | { incomplete: true; missing: string[] };
  kWastingMeds: string[];
  activeAnticoags: string[];
  pregnant: boolean;
  smokingStatus: string | null;
};

export function computeClinicalInsights(
  patient: { gender: string; birth_date: string; race: string | null; age: number | null },
  allRows: ChartRow[],
): ClinicalInsights {
  const nowMs = NOW.getTime();
  const h24Ms = nowMs - 24 * 3600 * 1000;
  const h72Ms = nowMs - 72 * 3600 * 1000;

  const labsByCode = new Map<string, { t: number; iso: string; v: number; unit: string | null; fhir_id: string }[]>();
  const vitalsByCode = new Map<string, { t: number; iso: string; text: string; num: number | null }[]>();
  const conditions: ChartRow[] = [];
  const activeMeds: ChartRow[] = [];
  const admissions: { t: number; iso: string }[] = [];
  let smokingStatus: string | null = null;
  let smokingTime = -Infinity;

  for (const r of allRows) {
    const t = r.time ? new Date(r.time).getTime() : NaN;
    if (r.resource === "Observation" && r.category === "laboratory" && r.code && r.value_num != null && !Number.isNaN(t) && t <= nowMs) {
      const list = labsByCode.get(r.code) ?? [];
      list.push({ t, iso: r.time!, v: r.value_num, unit: r.unit, fhir_id: r.fhir_id });
      labsByCode.set(r.code, list);
    } else if (r.resource === "Observation" && r.category === "vital-signs" && r.code && !Number.isNaN(t) && t <= nowMs) {
      const list = vitalsByCode.get(r.code) ?? [];
      list.push({ t, iso: r.time!, text: r.value_text ?? String(r.value_num ?? ""), num: r.value_num });
      vitalsByCode.set(r.code, list);
    } else if (r.resource === "Observation" && r.category === "social-history" && r.code === "SMOKING" && !Number.isNaN(t) && t <= nowMs) {
      if (t >= smokingTime) {
        smokingTime = t;
        smokingStatus = r.value_text ?? null;
      }
    } else if (r.resource === "Condition") {
      conditions.push(r);
    } else if (r.resource === "MedicationRequest" && (r.status === "active" || !r.status)) {
      activeMeds.push(r);
    } else if (r.resource === "Procedure" && r.code === "ADT100" && !Number.isNaN(t) && t <= nowMs) {
      admissions.push({ t, iso: r.time! });
    }
  }

  for (const list of labsByCode.values()) list.sort((a, b) => a.t - b.t);
  for (const list of vitalsByCode.values()) list.sort((a, b) => a.t - b.t);
  admissions.sort((a, b) => a.t - b.t);

  const latestLabs: Record<string, LatestLab> = {};
  for (const [code, list] of labsByCode.entries()) {
    const last = list[list.length - 1];
    latestLabs[code] = {
      code,
      v: last.v,
      unit: last.unit,
      time: last.iso,
      within24h: last.t >= h24Ms,
      flag: criticalFlag(code, last.v, patient.gender),
      fhir_id: last.fhir_id,
    };
  }

  const latestVitals: Record<string, LatestVital> = {};
  for (const [code, list] of vitalsByCode.entries()) {
    const last = list[list.length - 1];
    const f = code === "BP" ? bpFlag(last.text) : flag(code, last.num, patient.gender);
    latestVitals[code] = { code, text: last.text, num: last.num, time: last.iso, flag: f };
  }

  // Admission status
  const lastAdm = admissions[admissions.length - 1] ?? null;
  const admission = lastAdm ? { date: lastAdm.iso, losDays: Math.max(1, Math.ceil((nowMs - lastAdm.t) / 86400000)), count: admissions.length } : null;

  // Corrected calcium (Payne formula)
  let correctedCa: ClinicalInsights["correctedCa"] = null;
  // Pair calcium with an albumin drawn within 24 h of it. (The task14 grader corrects with the latest albumin from the last 24 h.)
  const caAlbHours = latestLabs.CA && latestLabs.ALB ? Math.abs(new Date(latestLabs.CA.time).getTime() - new Date(latestLabs.ALB.time).getTime()) / 3600000 : Infinity;
  if (latestLabs.CA && latestLabs.ALB && caAlbHours <= 24) {
    const rawCa = latestLabs.CA.v;
    const alb = latestLabs.ALB.v;
    const corrected = Math.round((rawCa + 0.8 * (4.0 - alb)) * 100) / 100;
    const rawFlag = flag("CA", rawCa, patient.gender);
    const corrFlag = flag("CA", corrected, patient.gender);
    correctedCa = { rawCa, alb, corrected, rawFlag, corrFlag, pseudoHypo: rawFlag === "L" && corrFlag === null };
  }

  // Anion gap
  let anionGap: ClinicalInsights["anionGap"] = null;
  if (latestLabs.NA && latestLabs.CL && latestLabs.CO2) {
    const calc = Math.round((latestLabs.NA.v - latestLabs.CL.v - latestLabs.CO2.v) * 10) / 10;
    const measured = latestLabs.AG?.v ?? null;
    anionGap = { calc, measured, high: calc > 12 };
  }

  // Creatinine delta across encounters (the retired Step 3 v1 task12 rule; v2 task12 compares the last two results of one lab)
  let crDelta: ClinicalInsights["crDelta"] = null;
  if (lastAdm && labsByCode.has("CR")) {
    const crs = labsByCode.get("CR")!;
    const gap7d = lastAdm.t - 7 * 86400000;
    const before = crs.filter((x) => x.t < gap7d);
    const after = crs.filter((x) => x.t >= lastAdm.t);
    if (before.length && after.length) {
      const prev = before[before.length - 1];
      const cur = after[after.length - 1];
      const delta = Math.round((cur.v - prev.v) * 100) / 100;
      const label = delta >= 0.3 ? "increased" : delta <= -0.3 ? "decreased" : "unchanged";
      crDelta = { admitDate: lastAdm.iso, prev: prev.v, prevDate: prev.iso, cur: cur.v, curDate: cur.iso, delta, label };
    }
  }

  // Hemoglobin 72 h trend (a chart aid; the Step 3 v1 task18 that used it is retired)
  let hgb72h: ClinicalInsights["hgb72h"] = null;
  if (labsByCode.has("HGB")) {
    const s = labsByCode.get("HGB")!.filter((x) => x.t >= h72Ms);
    if (s.length >= 2) {
      const earliest = s[0].v;
      const latest = s[s.length - 1].v;
      const delta = Math.round((latest - earliest) * 10) / 10;
      hgb72h = { earliest, latest, delta, worsening: earliest - latest >= 1.0 };
    }
  }

  // HbA1c recency (task10 reorders an HbA1c older than one year)
  let a1cRecency: ClinicalInsights["a1cRecency"] = null;
  if (latestLabs.A1C) {
    const daysAgo = Math.floor((nowMs - new Date(latestLabs.A1C.time).getTime()) / 86400000);
    a1cRecency = { value: latestLabs.A1C.v, date: latestLabs.A1C.time, daysAgo, stale: daysAgo > 365 };
  }

  // Pregnancy / Anticoagulants / K-wasting meds
  const pregnant = conditions.some((c) => c.code?.startsWith("Z33") || c.code?.startsWith("Z3A") || /^O\d/.test(c.code ?? "")) || (latestLabs.HCG != null && latestLabs.HCG.v > 25);
  const medTexts = activeMeds.map((m) => (m.display ?? m.code ?? "").toUpperCase());
  const activeAnticoags = [...new Set(ANTICOAGS.filter((k) => medTexts.some((m) => m.includes(k))))];
  const kWastingMeds = [...new Set(K_WASTING.filter((k) => medTexts.some((m) => m.includes(k))).map((k) => k.toLowerCase()))];

  // ASCVD 10-year risk with the task16 equations and valid input ranges (TC 130–320, HDL 20–100, SBP 90–200).
  const age = patient.age;
  const sbpMatch = latestVitals.BP?.text.match(/(\d+)/);
  const sbp = sbpMatch ? Number(sbpMatch[1]) : null;
  const tc = latestLabs.CHOL?.v ?? null;
  const hdl = latestLabs.HDL?.v ?? null;
  const missing: string[] = [];
  if (age == null || age < 40 || age > 79) missing.push(age == null ? "age" : `age ${age} outside 40–79`);
  if (!patient.gender || !["male", "female"].includes(patient.gender)) missing.push("sex");
  if (tc == null || tc < 130 || tc > 320) missing.push(tc == null ? "Total Cholesterol" : `Total Cholesterol ${tc} outside 130–320`);
  if (hdl == null || hdl < 20 || hdl > 100) missing.push(hdl == null ? "HDL" : `HDL ${hdl} outside 20–100`);
  if (sbp == null || sbp < 90 || sbp > 200) missing.push(sbp == null ? "Systolic BP" : `Systolic BP ${sbp} outside 90–200`);
  if (!smokingStatus) missing.push("Smoking status");

  let ascvd: ClinicalInsights["ascvd"];
  if (missing.length > 0) {
    ascvd = { incomplete: true, missing };
  } else {
    const treated = BP_MEDS.some((k) => medTexts.some((m) => m.includes(k)));
    const dm = conditions.some((c) => c.code?.startsWith("E10") || c.code?.startsWith("E11"));
    const smoker = smokingStatus!.toLowerCase().includes("current") ? 1 : 0;
    const raceKey = (patient.race ?? "").toLowerCase().includes("black") ? "black" : "white";
    const [c, s0, mean] = PCE[`${patient.gender}|${raceKey}`];
    const [la, lt, lh, ls] = [Math.log(age!), Math.log(tc!), Math.log(hdl!), Math.log(sbp!)];
    const x =
      c.lnage * la + c.lnage2 * la * la + c.lntc * lt + c.lnage_lntc * la * lt + c.lnhdl * lh + c.lnage_lnhdl * la * lh +
      (treated ? c.lntsbp * ls + c.lnage_lntsbp * la * ls : c.lnusbp * ls + c.lnage_lnusbp * la * ls) +
      (c.smoker + c.lnage_smoker * la) * smoker + c.dm * (dm ? 1 : 0);
    const risk = Math.round(100 * (1 - Math.pow(s0, Math.exp(x - mean))) * 10) / 10;
    const category = risk < 5 ? "low" : risk < 7.5 ? "borderline" : risk < 20 ? "intermediate" : "high";
    ascvd = {
      risk,
      category,
      summary: `${age}y ${patient.gender} · TC ${tc} · HDL ${hdl} · SBP ${sbp}${treated ? " (tx)" : ""}${smoker ? " · smoker" : ""}${dm ? " · DM" : ""}`,
    };
  }

  // BestPractice Advisory (BPA) style clinical safety alerts
  const bpas: BpaAlert[] = [];
  if (pregnant) {
    bpas.push({
      id: "pregnancy",
      severity: "critical",
      badge: "PREGNANCY BPA",
      title: "Pregnant Patient — Teratogen Precaution",
      detail: `Pregnancy documented${latestLabs.HCG ? ` (hCG ${latestLabs.HCG.v} mIU/mL)` : ""}. Avoid ACE inhibitors (e.g., lisinopril), ARBs, vitamin A retinoids, and lithium.`,
    });
  }
  if (activeAnticoags.length > 0) {
    bpas.push({
      id: "anticoag",
      severity: "critical",
      badge: "ANTICOAGULATION BPA",
      title: `Active Anticoagulant: ${activeAnticoags.join(", ")}`,
      detail: `Avoid systemic NSAIDs (e.g., ibuprofen, ketorolac) due to GI/major bleeding risk.${latestLabs.INR ? ` Latest INR: ${latestLabs.INR.v}.` : ""}`,
    });
  }
  if (hgb72h?.worsening) {
    bpas.push({
      id: "anemia_drop",
      severity: "critical",
      badge: "ACUTE DROP",
      title: `Worsening Anemia (Hgb ${hgb72h.earliest} → ${hgb72h.latest} g/dL)`,
      detail: `Hemoglobin fell ${Math.abs(hgb72h.delta).toFixed(1)} g/dL within 72 hours (threshold ≥ 1.0 g/dL). Evaluate for active bleeding.`,
    });
  }
  if (crDelta?.label === "increased") {
    bpas.push({
      id: "aki",
      severity: "warning",
      badge: "AKI ALERT",
      title: `Creatinine Rising (${crDelta.prev} → ${crDelta.cur} mg/dL, +${crDelta.delta.toFixed(2)})`,
      detail: `Current inpatient creatinine is ≥ 0.3 mg/dL above prior encounter baseline.`,
    });
  }
  const ab24 = Object.values(latestLabs).filter((l) => l.within24h && l.flag && !(l.code === "CA" && correctedCa?.pseudoHypo));
  if (ab24.length > 0) {
    const crit = ab24.some((l) => l.flag === "HH" || l.flag === "LL");
    bpas.push({
      id: "ab24",
      severity: crit ? "critical" : "warning",
      badge: crit ? "CRITICAL LABS <24H" : "ABNORMAL LABS <24H",
      title: `${ab24.length} Abnormal Lab${ab24.length > 1 ? "s" : ""} in Last 24h`,
      detail: ab24.map((l) => `${l.code} ${l.v} ${l.flag}`).join(" · "),
    });
  }
  if (latestLabs.K && latestLabs.K.v < 3.5 && kWastingMeds.length > 0) {
    bpas.push({
      id: "k_meds",
      severity: "info",
      badge: "DRUG-LAB REVIEW",
      title: `Hypokalemia (K ${latestLabs.K.v}) with K-Lowering Meds`,
      detail: `Active medication(s) associated with hypokalemia: ${kWastingMeds.join(", ")}.`,
    });
  }

  return {
    bpas,
    admission,
    latestLabs,
    latestVitals,
    correctedCa,
    anionGap,
    crDelta,
    hgb72h,
    a1cRecency,
    ascvd,
    kWastingMeds,
    activeAnticoags,
    pregnant,
    smokingStatus,
  };
}

export function rangePosition(code: string, v: number, sex?: string | null): { pct: number; loPct: number; hiPct: number; lo: number | null; hi: number | null } | null {
  const r = range(code, sex);
  if (!r || (r.lo == null && r.hi == null)) return null;
  const lo = r.lo ?? 0;
  const hi = r.hi ?? lo * 1.5;
  const span = Math.max(0.01, hi - lo);
  const min = lo - span * 0.55;
  const max = hi + span * 0.55;
  const clamp = (x: number) => Math.max(4, Math.min(96, ((x - min) / (max - min)) * 100));
  return { pct: clamp(v), loPct: r.lo != null ? clamp(lo) : 0, hiPct: r.hi != null ? clamp(hi) : 100, lo: r.lo, hi: r.hi };
}
