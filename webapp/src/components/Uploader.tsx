"use client";
import { useState } from "react";

type RowResult = { row: number; id: string; errors: string[]; warnings: string[] };

export function TaskUploader() {
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<{ n: number; n_errors: number; results: RowResult[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(mode: "preview" | "commit") {
    if (!file) return;
    setBusy(true); setMsg(null);
    const fd = new FormData();
    fd.set("file", file); fd.set("mode", mode);
    const r = await fetch("/api/import/tasks", { method: "POST", body: fd });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setMsg(j.error ?? "upload failed"); if (j.results) setRes({ n: j.results.length, n_errors: j.results.filter((x: RowResult) => x.errors.length).length, results: j.results }); return; }
    if (mode === "preview") setRes(j);
    else { setMsg(`Saved ${j.n} task(s) as drafts (upload #${j.upload_id}). Frozen tasks were not changed.`); setRes(null); }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2 items-center">
        <input type="file" accept=".csv,.json" aria-label="Task file (CSV or JSON)" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setRes(null); setMsg(null); }} className="text-sm" />
        <button className="btn" disabled={!file || busy} onClick={() => send("preview")}>Validate &amp; preview</button>
        <button className="btn btn-primary" disabled={!res || res.n_errors > 0 || busy} onClick={() => send("commit")}>Save as drafts</button>
      </div>
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
      {res && (
        <div className="mt-3">
          <p className="text-sm">{res.n} row(s) · <span className={res.n_errors ? "text-bad" : "text-ok"}>{res.n_errors} with errors</span></p>
          <div className="overflow-x-auto mt-2 rounded-md border border-border max-h-96">
            <table className="tbl text-xs">
              <thead><tr><th>Row</th><th>id</th><th>Errors</th><th>Warnings</th></tr></thead>
              <tbody>{res.results.map((r) => (
                <tr key={r.row} className={r.errors.length ? "bg-bad-soft" : ""}><td className="num">{r.row}</td><td>{r.id}</td>
                  <td className="text-bad">{r.errors.join("; ")}</td><td className="text-warn">{r.warnings.join("; ")}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function RunsUploader() {
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [errs, setErrs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!file) return;
    setBusy(true); setMsg(null); setErrs([]);
    const fd = new FormData();
    fd.set("file", file); if (source) fd.set("source", source);
    const r = await fetch("/api/import/runs", { method: "POST", body: fd });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setMsg(j.error ?? "upload failed"); setErrs(j.errors ?? []); return; }
    setMsg(`Loaded ${j.n_runs} run(s) as "${j.source}".`);
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2 items-center">
        <input type="file" accept=".jsonl" aria-label="Runs JSONL" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
        <input className="input" placeholder="source name (default: file name)" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source name" />
        <button className="btn btn-primary" disabled={!file || busy} onClick={send}>Upload runs</button>
      </div>
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
      {errs.length > 0 && <ul className="mt-1 text-xs text-bad list-disc pl-5">{errs.map((e) => <li key={e}>{e}</li>)}</ul>}
    </div>
  );
}
