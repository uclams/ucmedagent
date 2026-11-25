"use client";
import { useState } from "react";
import Link from "next/link";
import { ActionBadge, Chip, AutomaticGrade } from "@/components/ui";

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
    <section className="mb-4 card overflow-hidden border-l-[3px] border-l-accent" aria-label="Agent replay">
      <div className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-rule">
        <span className="text-[11.5px] font-semibold text-accent">Agent replay</span>
        <Link className="link text-[12.5px]" href={`/runs/${encodeURIComponent(run.id)}`}>
          {run.source} · {run.task_id} · run {run.run}
        </Link>
        <AutomaticGrade ok={run.correct} />
        <span className="text-[12px] text-muted inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-hl border border-[var(--warn)]/50" aria-hidden />
          {totalReadCount} chart record{totalReadCount !== 1 ? "s" : ""} read by the agent
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <Link className="btn btn-sm" href={`/runs/${encodeURIComponent(run.id)}`}>
            Open trajectory
          </Link>
          <Link className="btn btn-sm btn-ghost" href={`/ehr/${mrn}?tab=${tab}`}>
            Exit replay
          </Link>
        </div>
      </div>

      <div className="p-3 grid gap-3">
        {taskInstruction && (
          <p className="text-[12.5px]">
            <span className="text-muted mr-1.5">Task</span>
            <span className="text-fg">{taskInstruction}</span>
          </p>
        )}

        <div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[12px] text-muted mr-1.5">Steps</span>
            <button
              type="button"
              onClick={() => setSelectedStep(null)}
              aria-pressed={selectedStep === null}
              className={`h-6 px-2 rounded-md text-[12px] border cursor-pointer ${
                selectedStep === null ? "bg-accent-soft text-accent border-transparent font-medium" : "bg-panel text-fg border-border hover:bg-panel-2"
              }`}
            >
              All
            </button>
            {steps.map((s) => {
              const isSel = selectedStep === s.idx;
              const tone = s.action === "POST" ? "text-warn" : s.action === "FINISH" ? "text-ok" : s.action === "GET" ? "text-accent" : "text-bad";
              return (
                <button
                  key={s.idx}
                  type="button"
                  onClick={() => setSelectedStep(isSel ? null : s.idx)}
                  aria-pressed={isSel}
                  className={`h-6 px-2 rounded-md text-[12px] border flex items-center gap-1 cursor-pointer ${
                    isSel ? "bg-accent-soft border-transparent" : "bg-panel border-border hover:bg-panel-2"
                  }`}
                >
                  <span className="text-muted tnum">{s.round + 1}</span>
                  <span className={`font-medium ${tone}`}>{s.action}</span>
                  {s.action === "GET" && <span className="text-subtle tnum">{s.read_ids.length}</span>}
                </button>
              );
            })}
          </div>

          {activeStep && (
            <div className="mt-2 rounded-md border border-border bg-panel-2 p-2.5 text-[12px]">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="font-medium">Step {activeStep.round + 1}</span>
                <ActionBadge action={activeStep.action} />
                {activeStep.url && <code className="text-[11.5px] break-all text-fg">{activeStep.url.replace(/^https?:\/\/[^/]+\/fhir\//, "")}</code>}
                <span className="ml-auto text-[11.5px] text-muted tnum">{activeStep.latency_s.toFixed(1)} s</span>
              </div>
              <pre className="pre bg-panel border border-border rounded-md p-2 max-h-40 overflow-auto">{activeStep.model_output || "(empty)"}</pre>
              {activeStep.payload && (
                <details className="mt-1.5">
                  <summary className="text-[11.5px] cursor-pointer text-muted">Order payload</summary>
                  <pre className="pre bg-panel border border-border rounded-md p-2 mt-1 max-h-48 overflow-auto">{JSON.stringify(activeStep.payload, null, 2)}</pre>
                </details>
              )}
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-2 gap-3">
          <div className="rounded-md border border-border overflow-hidden">
            <div className="section-h">
              <span>Pended orders</span>
              <span className="ml-auto text-[11.5px] font-normal text-muted">
                {orders.length} placed · {missingOrders.length} missing
              </span>
            </div>
            <div className="p-2 grid gap-1.5">
              {orders.length === 0 && missingOrders.length === 0 && (
                <div className="text-[12.5px] text-muted px-1 py-1">No orders placed, and none expected.</div>
              )}
              {orders.map((o) => (
                <div key={o.idx} className="rounded-md border border-border p-2 text-[12.5px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{o.kind}</span>
                    <code className="text-[11.5px] px-1 rounded bg-panel-2 border border-border">{o.code}</code>
                    {o.dose && <span className="text-muted">{o.dose}</span>}
                    <span className="ml-auto">
                      {o.matched ? <Chip tone="ok">Matches expected</Chip> : <Chip tone="bad">Not expected</Chip>}
                    </span>
                  </div>
                  <details className="mt-1">
                    <summary className="text-[11px] cursor-pointer text-muted">Payload</summary>
                    <pre className="pre text-[11px] bg-panel-2 p-2 mt-1 border border-border rounded-md max-h-36 overflow-auto">
                      {JSON.stringify(o.payload, null, 2)}
                    </pre>
                  </details>
                </div>
              ))}
              {missingOrders.map((m, i) => (
                <div key={i} className="rounded-md border border-dashed border-[var(--bad)]/50 p-2 text-[12.5px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{m.kind}</span>
                    <code className="text-[11.5px] px-1 rounded bg-panel-2 border border-border">{m.code}</code>
                    {m.dose && <span className="text-muted">{m.dose}</span>}
                    <span className="ml-auto">
                      <Chip tone="bad">Expected, not placed</Chip>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-border overflow-hidden">
            <div className="section-h">
              <span>Answer</span>
              {expectedClass && <span className="ml-auto text-[11.5px] font-normal text-muted">Case: {expectedClass}</span>}
            </div>
            <div className="p-2.5 grid gap-2 text-[12.5px]">
              <div>
                <div className="text-[11.5px] text-muted">Agent FINISH</div>
                <div className="pre bg-panel-2 border border-border rounded-md px-2 py-1 mt-0.5">{run.result ?? `(no FINISH: ${run.status})`}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-muted">Expected</div>
                <div className="pre bg-panel-2 border border-border rounded-md px-2 py-1 mt-0.5">{expectedFinish ?? "—"}</div>
              </div>
              {expectedNote && <p className="text-[11.5px] text-muted">{expectedNote}</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
