"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Rec = {
  mrn: string; given: string; family: string; sex: string; dob: string; race: string; abnormal: boolean; purpose: string;
  labs: (string | number)[][]; vitals: (string | number)[][]; conditions: (string | number)[][]; meds: (string | number)[][];
  procedures: (string | number)[][]; social: (string | number)[][];
};
type Section = { key: keyof Rec; title: string; cols: { label: string; num?: boolean; time?: boolean; w?: string }[]; blank: () => (string | number)[] };

const NOW = "2023-11-13T05:00:00+00:00";
const SECTIONS: Section[] = [
  { key: "labs", title: "Lab results", cols: [{ label: "Code", w: "w-[90px]" }, { label: "Time (ISO)", time: true }, { label: "Value", num: true, w: "w-[110px]" }], blank: () => ["K", NOW, 4.0] },
  { key: "vitals", title: "Vital signs (text values, e.g. 128/76 or 98)", cols: [{ label: "Code", w: "w-[110px]" }, { label: "Time (ISO)", time: true }, { label: "Value", w: "w-[140px]" }], blank: () => ["BP", NOW, "128/76"] },
  { key: "conditions", title: "Problems", cols: [{ label: "ICD-10", w: "w-[90px]" }, { label: "Display" }, { label: "Time (ISO)", time: true }], blank: () => ["I10", "Essential (primary) hypertension", NOW] },
  { key: "meds", title: "Medications", cols: [{ label: "Medication text" }, { label: "Freq", w: "w-[100px]" }, { label: "Route", w: "w-[120px]" }, { label: "Dose", num: true, w: "w-[90px]" }, { label: "Unit", w: "w-[80px]" }, { label: "Time (ISO)", time: true }], blank: () => ["ACETAMINOPHEN 500 MG PO TABS", "Q6H PRN", "Oral", 500, "mg", NOW] },
  { key: "procedures", title: "Admissions / procedures (ADT100 = Admit to Inpatient)", cols: [{ label: "Code", w: "w-[100px]" }, { label: "Display" }, { label: "Time (ISO)", time: true }], blank: () => ["ADT100", "Admit to Inpatient", "2023-11-12T08:00:00+00:00"] },
  { key: "social", title: "Social history", cols: [{ label: "Code", w: "w-[110px]" }, { label: "Time (ISO)", time: true }, { label: "Value" }], blank: () => ["SMOKING", NOW, "Never smoker"] },
];

export function SyntheticEditor({ initial, mode, edits }: { initial: Rec; mode: "local" | "db-only"; edits: { id: number; editor: string; created_at: string; summary: string; applied: string }[] }) {
  const router = useRouter();
  const [rec, setRec] = useState<Rec>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; errors?: string[] } | null>(null);
  const dirty = JSON.stringify(rec) !== JSON.stringify(initial);

  const setRow = (k: keyof Rec, i: number, j: number, v: string, num?: boolean) =>
    setRec((r) => ({ ...r, [k]: (r[k] as (string | number)[][]).map((row, ri) => ri !== i ? row : row.map((c, ci) => ci !== j ? c : num ? (v === "" ? "" : Number(v)) : v)) }));
  const delRow = (k: keyof Rec, i: number) => setRec((r) => ({ ...r, [k]: (r[k] as unknown[][]).filter((_, ri) => ri !== i) }));
  const addRow = (s: Section) => setRec((r) => ({ ...r, [s.key]: [...(r[s.key] as unknown[][]), s.blank()] }));

  async function save() {
    setBusy(true); setMsg(null);
    const r = await fetch(`/api/synthetic/${rec.mrn}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ record: rec }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? `failed (${r.status})`, errors: j.errors }); return; }
    setMsg({ ok: true, text: `Saved (${j.applied}). ${j.detail ?? ""}` });
    router.refresh();
  }

  return (
    <section className="card overflow-hidden border-l-[3px] border-l-[var(--synthetic)] p-3" aria-label="Edit synthetic chart">
      <div className="flex items-center gap-2 mb-2">
        <span className="badge badge-synthetic">Synthetic patient</span>
        <h2 className="text-[13.5px] font-semibold">Edit chart</h2>
      </div>
      <div className="rounded-md px-3 py-2 mb-3 text-[12px] bg-warn-soft text-warn">
        <b>Editing changes task answers.</b> Graders compute expected answers from this chart, so after saving re-validate the tasks that use this
        patient: <code>.venv/bin/python scripts/validate_tasks.py ucla/tasks/ucla_tasks_v1.json --new</code> (and rerun model runs if tasks are frozen).
        {mode === "local"
          ? " Local mode: saves write data/synthetic/cohort.json and reload this patient into the FHIR server."
          : " This environment has no FHIR server: saves go to the database only. Download cohort.json and load it locally with scripts/synth_patients.py."}
      </div>
      <div className="flex flex-wrap gap-2 items-end mb-2 text-[12px]">
        {(["given", "family"] as const).map((k) => (
          <label key={k} className="flex flex-col text-[11px] text-muted">{k === "given" ? "First name" : "Last name"}
            <input className="input" value={rec[k]} onChange={(e) => setRec({ ...rec, [k]: e.target.value })} /></label>
        ))}
        <label className="flex flex-col text-[11px] text-muted">Sex
          <select className="input" value={rec.sex} onChange={(e) => setRec({ ...rec, sex: e.target.value })}><option>female</option><option>male</option></select></label>
        <label className="flex flex-col text-[11px] text-muted">DOB
          <input className="input w-28" value={rec.dob} onChange={(e) => setRec({ ...rec, dob: e.target.value })} placeholder="YYYY-MM-DD" /></label>
        <label className="flex flex-col text-[11px] text-muted">Race
          <select className="input" value={rec.race} onChange={(e) => setRec({ ...rec, race: e.target.value })}><option>white</option><option>black</option><option>asian</option></select></label>
        <label className="flex items-center gap-1 pb-1"><input type="checkbox" checked={rec.abnormal} onChange={(e) => setRec({ ...rec, abnormal: e.target.checked })} /> abnormal (cohort design)</label>
        <label className="flex flex-col text-[11px] text-muted flex-1 min-w-[260px]">Purpose
          <input className="input" value={rec.purpose} onChange={(e) => setRec({ ...rec, purpose: e.target.value })} /></label>
      </div>
      {SECTIONS.map((s) => (
        <div key={s.key} className="mb-2">
          <div className="section-h rounded-t-md border border-border">{s.title} <span className="font-normal text-subtle">{(rec[s.key] as unknown[]).length}</span>
            <button type="button" className="btn btn-sm ml-auto" onClick={() => addRow(s)}>Add row</button></div>
          {(rec[s.key] as (string | number)[][]).length > 0 && (
            <table className="tbl table-fixed"><thead><tr>{s.cols.map((c) => <th key={c.label} className={c.w ?? (c.time ? "w-[230px]" : "")}>{c.label}</th>)}<th className="w-20" /></tr></thead>
              <tbody>{(rec[s.key] as (string | number)[][]).map((row, i) => (
                <tr key={i}>
                  {s.cols.map((c, j) => (
                    <td key={j} className={c.w ?? (c.time ? "w-[230px]" : "")}>
                      <input aria-label={`${s.title} row ${i + 1} ${c.label}`} className={`input w-full ${c.time ? "font-mono" : ""}`} type={c.num ? "number" : "text"} step="any"
                        value={row[j] as string | number} onChange={(e) => setRow(s.key, i, j, e.target.value, c.num)} />
                    </td>
                  ))}
                  <td><button type="button" className="btn btn-sm btn-ghost text-bad" aria-label={`Delete ${s.title} row ${i + 1}`} onClick={() => delRow(s.key, i)}>Remove</button></td>
                </tr>))}
              </tbody></table>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={save}>{busy ? "Saving…" : "Save chart"}</button>
        <button type="button" className="btn" disabled={!dirty || busy} onClick={() => setRec(initial)}>Discard changes</button>
        <a className="btn" href="/api/export/cohort.json">Download cohort.json</a>
        {msg && <span role="status" className={msg.ok ? "text-ok" : "text-bad"}>{msg.text}</span>}
      </div>
      {msg?.errors && <ul className="text-bad text-[11px] list-disc pl-5 mt-1">{msg.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {edits.length > 0 && (
        <details className="mt-2"><summary className="text-[12px] cursor-pointer">Edit history ({edits.length})</summary>
          <table className="tbl mt-1"><thead><tr><th>When</th><th>Who</th><th>Applied</th><th>What</th></tr></thead>
            <tbody>{edits.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{String(e.created_at).slice(0, 19).replace("T", " ")}</td><td>{e.editor}</td><td>{e.applied}</td><td className="text-[11px]">{e.summary}</td></tr>)}</tbody></table>
        </details>
      )}
    </section>
  );
}
