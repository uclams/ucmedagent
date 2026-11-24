"use client";
import { useState } from "react";
import Link from "next/link";
import { ActionBadge, Chip, Verdict } from "@/components/ui";

export type ReplayStepLite = {
  idx: number;
  round: number;
  action: string;
  model_output: string;
  url: string | null;
  payload: Record<string, unknown> | null;
  read_ids: string[];
  fhir_ok: boolean | null;
  latency_s: number;
};

export type ReplayOrderMatch = {
  idx: number;
  kind: string;
  code: string;
  dose: string;
  matched: boolean;
  payload: Record<string, unknown>;
};

export type MissingOrder = {
  kind: string;
  code: string;
  dose: string;
  payload: Record<string, unknown>;
};

type Props = {
  mrn: string;
  tab: string;
  run: { id: string; source: string; task_id: string; run: number; correct: boolean; status: string; result: string | null; cost_usd: number; wall_s: number };
  taskInstruction: string | null;
  steps: ReplayStepLite[];
  orders: ReplayOrderMatch[];
  missingOrders: MissingOrder[];
  expectedFinish: string | null;
  expectedNote: string | null;
  expectedClass: string | null;
  totalReadCount: number;
};

export function ReplayBar({
  mrn,
  tab,
  run,
  taskInstruction,
  steps,
  orders,
  missingOrders,
  expectedFinish,
  expectedNote,
  expectedClass,
  totalReadCount,
}: Props) {
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const activeStep = selectedStep != null ? steps.find((s) => s.idx === selectedStep) ?? null : null;

  return (
    <section className="mb-3 border-2 border-[#0f3b75] bg-panel rounded-sm shadow-xs overflow-hidden" aria-label="Agent replay workbench">
      {/* Header strip */}
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 text-[12px] text-white" style={{ background: "#0f3b75" }}>
        <span className="font-bold tracking-wide uppercase text-[11px] px-1.5 py-0.5 rounded-xs bg-white/15">Agent Replay</span>
        <Link className="font-semibold underline underline-offset-2 text-white hover:text-amber-200" href={`/runs/${encodeURIComponent(run.id)}`}>
          {run.source} · {run.task_id} · run {run.run}
        </Link>
        <Verdict ok={run.correct} />
        <span className="text-[11px] text-white/85">
          {totalReadCount} chart record{totalReadCount !== 1 ? "s" : ""} read · highlighted{" "}
          <span className="px-1 py-px bg-hl text-[#1a1f26] font-semibold rounded-xs">yellow</span> below
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Link className="px-2 py-0.5 rounded-sm bg-white text-[#0f172a] font-semibold text-[11px] hover:bg-slate-100" href={`/runs/${encodeURIComponent(run.id)}`}>
            Full Trajectory
          </Link>
          <Link className="px-2 py-0.5 rounded-sm bg-white/15 text-white border border-white/40 font-medium text-[11px] hover:bg-white/25" href={`/ehr/${mrn}?tab=${tab}`}>
            Exit Replay ✕
          </Link>
        </div>
      </div>

      <div className="p-2.5 grid gap-2.5">
        {taskInstruction && (
          <div className="text-[12px] bg-panel-2 border border-border rounded-sm px-2.5 py-1.5">
            <span className="font-bold text-muted uppercase text-[10px] mr-1.5">Clinical Prompt</span>
            <span className="text-fg font-medium">{taskInstruction}</span>
          </div>
        )}

        {/* Step-by-step interactive scrubber */}
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted mr-1">Timeline ({steps.length} steps):</span>
            <button
              type="button"
              onClick={() => setSelectedStep(null)}
              className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold border cursor-pointer ${
                selectedStep === null
                  ? "bg-[#0f3b75] text-white border-[#0f3b75]"
                  : "bg-panel text-fg border-border hover:border-[#0f3b75]"
              }`}
            >
              Overview
            </button>
            {steps.map((s) => {
              const isSel = selectedStep === s.idx;
              return (
                <button
                  key={s.idx}
                  type="button"
                  onClick={() => setSelectedStep(isSel ? null : s.idx)}
                  className={`px-2 py-0.5 rounded-sm text-[11px] font-medium border flex items-center gap-1 cursor-pointer ${
                    isSel
                      ? "bg-[#0f3b75] text-white border-[#0f3b75]"
                      : "bg-panel text-fg border-border hover:border-[#0f3b75]"
                  }`}
                >
                  <span>#{s.round + 1}</span>
                  <span className={isSel ? "font-bold text-amber-200" : s.action === "POST" ? "text-warn font-bold" : s.action === "FINISH" ? "text-ok font-bold" : "text-accent font-bold"}>
                    {s.action}
                  </span>
                  {s.action === "GET" && <span className={isSel ? "text-white/80" : "text-muted"}>({s.read_ids.length})</span>}
                </button>
              );
            })}
          </div>

          {activeStep && (
            <div className="mt-2 border border-border rounded-sm bg-panel-2 p-2 text-[12px]">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-bold">Step {activeStep.round + 1}</span>
                <ActionBadge action={activeStep.action} />
                {activeStep.url && <code className="text-[11px] break-all text-fg">{activeStep.url.replace(/^https?:\/\/[^/]+\/fhir\//, "")}</code>}
                <span className="ml-auto text-[11px] text-muted">{activeStep.latency_s.toFixed(1)}s</span>
              </div>
              <pre className="pre bg-panel border border-border rounded-sm p-2 max-h-40 overflow-auto">{activeStep.model_output || "(empty)"}</pre>
              {activeStep.payload && (
                <details className="mt-1.5">
                  <summary className="text-[11px] cursor-pointer text-muted font-medium">Inspect FHIR order payload</summary>
                  <pre className="pre bg-panel border border-border rounded-sm p-2 mt-1 max-h-48 overflow-auto">{JSON.stringify(activeStep.payload, null, 2)}</pre>
                </details>
              )}
            </div>
          )}
        </div>

        {/* Orders Cart (Pended Orders) + Answer Comparison side-by-side */}
        <div className="grid lg:grid-cols-2 gap-2">
          <div className="border border-border rounded-sm overflow-hidden">
            <div className="section-h flex items-center justify-between">
              <span>Order Cart — Pended Agent Orders</span>
              <span className="text-[10px] font-normal text-muted">
                {orders.length} placed · {missingOrders.length} missing
              </span>
            </div>
            <div className="p-2 flex flex-col gap-1.5 bg-panel">
              {orders.length === 0 && missingOrders.length === 0 && (
                <div className="text-[12px] text-ok font-medium">✓ No orders placed and none expected.</div>
              )}
              {orders.map((o) => (
                <div
                  key={o.idx}
                  className={`border rounded-sm p-1.5 text-[12px] ${o.matched ? "border-emerald-300 bg-ok-soft/40" : "border-red-300 bg-bad-soft/50"}`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip tone="warn">PENDED</Chip>
                    <span className="font-semibold">{o.kind}</span>
                    <code className="text-[11px] px-1 bg-panel border border-border rounded-xs">{o.code}</code>
                    {o.dose && <span className="font-medium">{o.dose}</span>}
                    <span className="ml-auto">
                      {o.matched ? <Chip tone="ok">✓ matches expected</Chip> : <Chip tone="bad">✗ unexpected / wrong order</Chip>}
                    </span>
                  </div>
                  <details className="mt-1">
                    <summary className="text-[10px] cursor-pointer text-muted">JSON order payload</summary>
                    <pre className="pre text-[10.5px] bg-panel p-1.5 mt-1 border border-border rounded-xs max-h-36 overflow-auto">
                      {JSON.stringify(o.payload, null, 2)}
                    </pre>
                  </details>
                </div>
              ))}
              {missingOrders.map((m, i) => (
                <div key={i} className="border border-red-300 bg-bad-soft/50 rounded-sm p-1.5 text-[12px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip tone="bad">MISSING</Chip>
                    <span className="font-semibold">{m.kind}</span>
                    <code className="text-[11px] px-1 bg-panel border border-border rounded-xs">{m.code}</code>
                    {m.dose && <span>{m.dose}</span>}
                    <span className="ml-auto text-bad font-semibold text-[11px]">Expected order not placed</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-border rounded-sm overflow-hidden">
            <div className="section-h flex items-center justify-between">
              <span>Agent Answer vs Grader Answer Key</span>
              {expectedClass && <span className="text-[10px] font-normal text-muted">Case: {expectedClass}</span>}
            </div>
            <div className="p-2 grid gap-1.5 text-[12px] bg-panel">
              <div>
                <div className="text-[10px] font-bold uppercase text-muted">Agent FINISH Output</div>
                <div className="pre bg-panel-2 border border-border rounded-xs px-2 py-1 mt-0.5">{run.result ?? "(no FINISH — " + run.status + ")"}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-muted">Expected Answer</div>
                <div className="pre bg-panel-2 border border-border rounded-xs px-2 py-1 mt-0.5">{expectedFinish ?? "—"}</div>
              </div>
              {expectedNote && <p className="text-[11px] text-muted">{expectedNote}</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
