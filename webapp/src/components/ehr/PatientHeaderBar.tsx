"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type QuickPt = { mrn: string; label: string; synthetic: boolean; abnormal: boolean };
type RunOpt = { id: string; label: string; correct: boolean; task_id: string };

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

  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 bg-tabbar border border-border rounded-sm px-2 py-1 text-[12px]">
      {/* Open-chart workspace tab (Hyperspace-inspired) */}
      <div className="flex items-center gap-1.5 bg-panel border border-border rounded-sm px-2.5 py-1 shadow-2xs">
        <span className="h-2 w-2 rounded-full" style={{ background: synthetic ? "#7a3fd1" : "#0f3b75" }} aria-hidden />
        <span className="font-bold text-fg">{currentName}</span>
        <span className="font-mono text-[11px] text-muted">{currentMrn}</span>
        <button
          type="button"
          onClick={copyMrn}
          className="ml-0.5 px-1.5 py-px rounded-xs bg-panel-2 border border-border text-[10px] font-medium text-fg hover:border-[#0f3b75] cursor-pointer"
          title="Copy MRN"
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <Link
          href="/ehr"
          className="ml-1 text-muted hover:text-fg font-bold px-1 rounded-xs hover:bg-panel-2"
          title="Close chart and return to Patient Lists"
          aria-label="Close patient chart"
        >
          ✕
        </Link>
      </div>

      {/* Quick Patient Switcher */}
      <label className="flex items-center gap-1.5 text-[11px] text-muted whitespace-nowrap">
        <span className="hidden sm:inline font-medium">Switch chart:</span>
        <select
          className="input max-w-[240px]"
          value={currentMrn}
          aria-label="Switch to another patient chart"
          onChange={(e) => e.target.value && router.push(`/ehr/${e.target.value}`)}
        >
          <option value={currentMrn}>Current: {currentMrn} ({currentName})</option>
          <optgroup label="Featured Synthetic Cases (Abnormal)">
            {quickPatients
              .filter((p) => p.synthetic && p.abnormal && p.mrn !== currentMrn)
              .map((p) => (
                <option key={p.mrn} value={p.mrn}>
                  {p.mrn} · {p.label}
                </option>
              ))}
          </optgroup>
          <optgroup label="Synthetic Controls (Normal)">
            {quickPatients
              .filter((p) => p.synthetic && !p.abnormal && p.mrn !== currentMrn)
              .map((p) => (
                <option key={p.mrn} value={p.mrn}>
                  {p.mrn} · {p.label}
                </option>
              ))}
          </optgroup>
        </select>
      </label>

      {/* In-Chart Agent Replay Selector */}
      {patientRuns.length > 0 && (
        <label className="ml-auto flex items-center gap-1.5 text-[11px] text-muted">
          <span className="font-semibold text-fg">Replay Agent Run:</span>
          <select
            className="input max-w-[290px]"
            value={activeRunId ?? ""}
            aria-label="Replay an agent run on this chart"
            onChange={(e) => onRunChange(e.target.value)}
          >
            <option value="">— Normal Chart View —</option>
            {patientRuns.map((r) => (
              <option key={r.id} value={r.id}>
                {r.correct ? "✓" : "✗"} {r.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
