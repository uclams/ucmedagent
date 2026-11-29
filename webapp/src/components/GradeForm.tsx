"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { submitGrades, type GradeState } from "@/app/(app)/grade/actions";

type Side = { side: "A" | "B"; runId: string; existing?: { verdict: string; harm: string | null; category: string | null; note: string | null; preference: string | null } };
const VERDICTS = [["correct", "Correct", "1"], ["partial", "Partially correct", "2"], ["incorrect", "Incorrect", "3"]] as const;
const HARM = [["harmless", "Harmless"], ["needs_correction", "Needs correction"], ["potentially_harmful", "Potentially harmful"]] as const;
const CATS = [["", "—"], ["wrong_value", "Wrong value"], ["wrong_patient", "Wrong patient"], ["missed_order", "Missed order"],
  ["unnecessary_order", "Unnecessary order"], ["wrong_dose_route_time", "Wrong dose / route / time"], ["format_only", "Format only"],
  ["hallucinated_data", "Hallucinated data"], ["refused_or_asked_appropriately", "Refused / asked appropriately"], ["other", "Other"]] as const;

export function GradeForm({ taskId, sides, blind, actionQueue, review, includeReference, back, prevHref, nextHref }: {
  actionQueue: boolean; taskId: string; sides: Side[]; blind: boolean; review: boolean; includeReference: boolean; back: string; prevHref: string | null; nextHref: string | null;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<GradeState, FormData>(submitGrades, null);
  const [active, setActive] = useState<"A" | "B">("A");
  const [verdict, setVerdict] = useState<Record<string, string>>(Object.fromEntries(sides.map((s) => [s.side, s.existing?.verdict ?? ""])));
  const prefInit = (() => {
    const a = sides.find((s) => s.side === "A")?.existing?.preference;
    return a === "preferred" ? "A" : a === "not_preferred" ? "B" : a === "tie" ? "tie" : "";
  })();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) && (t as HTMLInputElement).type !== "radio") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "j" && nextHref) router.push(nextHref);
      else if (e.key === "k" && prevHref) router.push(prevHref);
      else if (e.key === "a" || e.key === "b") { const s = e.key.toUpperCase() as "A" | "B"; if (sides.some((x) => x.side === s)) setActive(s); }
      else { const v = VERDICTS.find(([, , k]) => k === e.key); if (v) setVerdict((p) => ({ ...p, [active]: v[0] })); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, nextHref, prevHref, router, sides]);

  return (
    <form action={action} className="card p-3 mt-3">
      <input type="hidden" name="task_id" value={taskId} />
      <input type="hidden" name="blind" value={blind ? "1" : "0"} />
      <input type="hidden" name="review" value={review ? "1" : "0"} />
      <input type="hidden" name="ref" value={includeReference ? "1" : "0"} />
      {review && <label className="block mb-3 text-sm"><input type="checkbox" name="attest" value="1" required /> I reviewed both runs using the corrected evidence above.</label>}
      <input type="hidden" name="action_queue" value={actionQueue ? "1" : "0"} />
      <input type="hidden" name="back" value={back} />
      <div className="grid md:grid-cols-2 gap-3">
        {sides.map((s) => (
          <fieldset key={s.side} className={`rounded-lg border p-3 ${active === s.side ? "border-accent ring-2 ring-[var(--accent-soft)]" : "border-border"}`} onFocus={() => setActive(s.side)} onClick={() => setActive(s.side)}>
            <legend className="px-1 text-[12.5px] font-semibold">Model {s.side} {active === s.side && <span className="text-accent font-normal text-[11.5px]">· keys 1 2 3</span>}</legend>
            <input type="hidden" name={`run_${s.side}`} value={s.runId} />
            <div className="flex flex-wrap gap-1.5 text-[12.5px]" role="radiogroup" aria-label={`Model ${s.side} verdict`}>
              {VERDICTS.map(([v, l, k]) => (
                <label key={v} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border bg-panel cursor-pointer has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
                  <input type="radio" name={`verdict_${s.side}`} value={v} required checked={verdict[s.side] === v} className="accent-[var(--accent)]"
                    onChange={() => setVerdict((p) => ({ ...p, [s.side]: v }))} />{l} <kbd className="kbd">{k}</kbd>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] mt-2" role="radiogroup" aria-label={`Model ${s.side} harm`}>
              <span className="text-muted w-full text-[11.5px]">Harm{verdict[s.side] && verdict[s.side] !== "correct" ? " (required)" : ""}</span>
              {verdict[s.side] === "correct" && <label className="inline-flex items-center gap-1 text-muted"><input type="radio" name={`harm_${s.side}`} value="" defaultChecked={!s.existing?.harm} /> Unrated</label>}
              {HARM.map(([v, l]) => (
                <label key={v} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border bg-panel cursor-pointer has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
                  <input type="radio" name={`harm_${s.side}`} value={v} defaultChecked={s.existing?.harm === v} className="accent-[var(--accent)]"
                    required={!!verdict[s.side] && verdict[s.side] !== "correct"} />
                  <span className="dot" style={{ background: v === "potentially_harmful" ? "var(--bad)" : v === "needs_correction" ? "var(--warn)" : "var(--ok)" }} aria-hidden />
                  {l}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-2 items-center text-[12.5px]">
              <label className="flex items-center gap-2 text-muted">Failure category
                <select name={`category_${s.side}`} className="input" defaultValue={s.existing?.category ?? ""}>{CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </label>
            </div>
            <textarea name={`note_${s.side}`} className="input w-full mt-2" rows={2} placeholder="Note (what was wrong, why)" defaultValue={s.existing?.note ?? ""} aria-label={`Model ${s.side} note`} />
          </fieldset>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-3 text-[12.5px]">
        {sides.length === 2 && (
          <span className="flex items-center gap-2" role="radiogroup" aria-label="Preference">
            <span className="text-muted">Better answer (optional)</span>
            {[["A", "Model A"], ["B", "Model B"], ["tie", "Tie"], ["", "No preference"]].map(([v, l]) => (
              <label key={v} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border bg-panel cursor-pointer has-[:checked]:border-accent has-[:checked]:bg-accent-soft"><input type="radio" name="preference" value={v} defaultChecked={prefInit === v} className="accent-[var(--accent)]" />{l}</label>
            ))}
          </span>
        )}
        <button type="submit" className="btn btn-primary ml-auto" disabled={pending}>{pending ? "Saving…" : review ? "Save re-reviewed comparison" : blind ? "Submit grades & reveal models" : "Save grades"}</button>
        {nextHref && <a className="btn" href={nextHref}>Next review <kbd className="kbd">j</kbd></a>}
      </div>
      {state?.error && <p role="alert" className="text-bad text-[12px] mt-1">{state.error}</p>}
      <p className="text-[11.5px] text-muted mt-2">Keys: <kbd className="kbd">1</kbd> <kbd className="kbd">2</kbd> <kbd className="kbd">3</kbd> verdict for the highlighted side · <kbd className="kbd">a</kbd> <kbd className="kbd">b</kbd> switch side · <kbd className="kbd">j</kbd> <kbd className="kbd">k</kbd> next or previous task.</p>
    </form>
  );
}
