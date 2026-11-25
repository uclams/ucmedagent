"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type QuickPt = { mrn: string; label: string; synthetic: boolean; abnormal: boolean };
type RunOpt = { id: string; label: string; correct: boolean; task_id: string };

/** Patient workspace bar: the open chart as a tab, a patient switcher, and the agent-replay picker. */
export function PatientHeaderBar({
  currentMrn,
  currentName,
  synthetic,
  quickPatients,
  patientRuns,
  activeRunId,
  activeTab,
  days,
}: {
  currentMrn: string;
  currentName: string;
  synthetic: boolean;
  quickPatients: QuickPt[];
  patientRuns: RunOpt[];
  activeRunId?: string;
  activeTab: string;
  days?: string;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  function copyMrn() {
    navigator.clipboard?.writeText(currentMrn).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  }

  function onRunChange(runId: string) {
    const u = new URLSearchParams();
    u.set("tab", activeTab);
    if (days) u.set("days", days);
    if (runId) u.set("run", runId);
    router.push(`/ehr/${currentMrn}?${u.toString()}`);
  }

  const others = quickPatients.filter((p) => p.mrn !== currentMrn);

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <Link href="/ehr" className="btn btn-ghost btn-sm text-muted" title="Back to Patient Lists">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Patient Lists
      </Link>

      <div className="flex items-center gap-2 h-8 pl-3 pr-1 rounded-md border border-border bg-panel" style={{ boxShadow: "var(--shadow-sm)" }}>
        <span className="dot" style={{ background: synthetic ? "var(--synthetic)" : "var(--accent)" }} aria-hidden />
        <span className="font-semibold text-[12.5px] text-fg">{currentName}</span>
        <span className="mono text-[11.5px] text-muted">{currentMrn}</span>
        <button type="button" onClick={copyMrn} className="btn btn-ghost btn-sm !h-6 !px-1.5 text-muted" title="Copy MRN" aria-label="Copy MRN">
          {copied ? (
            <span className="text-[11px] text-ok">Copied</span>
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15V5a2 2 0 0 1 2-2h10" />
            </svg>
          )}
        </button>
        <Link href="/ehr" className="btn btn-ghost btn-sm !h-6 !px-1.5 text-muted" title="Close chart" aria-label="Close patient chart">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
      </div>

      {others.length > 0 && (
        <select
          className="input max-w-[260px] text-muted"
          value=""
          aria-label="Open another patient chart"
          onChange={(e) => e.target.value && router.push(`/ehr/${e.target.value}`)}
        >
          <option value="">Switch patient…</option>
          <optgroup label="Synthetic: abnormal cases">
            {others
              .filter((p) => p.synthetic && p.abnormal)
              .map((p) => (
                <option key={p.mrn} value={p.mrn}>
                  {p.mrn} · {p.label}
                </option>
              ))}
          </optgroup>
          <optgroup label="Synthetic: normal controls">
            {others
              .filter((p) => p.synthetic && !p.abnormal)
              .map((p) => (
                <option key={p.mrn} value={p.mrn}>
                  {p.mrn} · {p.label}
                </option>
              ))}
          </optgroup>
        </select>
      )}

      {patientRuns.length > 0 && (
        <label className="ml-auto flex items-center gap-2 text-[12px] text-muted">
          <span className="font-medium">Agent replay</span>
          <select
            className={`input max-w-[320px] ${activeRunId ? "!border-accent text-fg" : ""}`}
            value={activeRunId ?? ""}
            aria-label="Replay an agent run on this chart"
            onChange={(e) => onRunChange(e.target.value)}
          >
            <option value="">Off: chart only</option>
            {patientRuns.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} · Automatic grade · {r.correct ? "Correct" : "Incorrect"}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
