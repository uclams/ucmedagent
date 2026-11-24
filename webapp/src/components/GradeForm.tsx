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

export function GradeForm({ taskId, sides, blind, back, prevHref, nextHref }: {
  taskId: string; sides: Side[]; blind: boolean; back: string; prevHref: string | null; nextHref: string | null;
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
    <form action={action} className="border border-border bg-panel p-2 mt-2">
      <input type="hidden" name="task_id" value={taskId} />
      <input type="hidden" name="blind" value={blind ? "1" : "0"} />
      <input type="hidden" name="back" value={back} />
      <div className="grid md:grid-cols-2 gap-2">
        {sides.map((s) => (
          <fieldset key={s.side} className={`border p-2 ${active === s.side ? "border-accent" : "border-border"}`} onFocus={() => setActive(s.side)}>
            <legend className="px-1 text-[12px] font-semibold">Grade Model {s.side} {active === s.side && <span className="text-accent font-normal">(keys 1/2/3)</span>}</legend>
            <input type="hidden" name={`run_${s.side}`} value={s.runId} />
            <div className="flex flex-wrap gap-3 text-[12px]" role="radiogroup" aria-label={`Model ${s.side} verdict`}>
              {VERDICTS.map(([v, l, k]) => (
                <label key={v} className="flex items-center gap-1">
                  <input type="radio" name={`verdict_${s.side}`} value={v} required checked={verdict[s.side] === v}
                    onChange={() => setVerdict((p) => ({ ...p, [s.side]: v }))} />{l} <kbd className="text-[10px] text-muted">{k}</kbd>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 text-[12px] mt-1.5" role="radiogroup" aria-label={`Model ${s.side} harm`}>
              <span className="text-muted">Harm{verdict[s.side] && verdict[s.side] !== "correct" ? " (required)" : ""}:</span>
              {HARM.map(([v, l]) => (
                <label key={v} className="flex items-center gap-1">
                  <input type="radio" name={`harm_${s.side}`} value={v} defaultChecked={s.existing?.harm === v}
                    required={!!verdict[s.side] && verdict[s.side] !== "correct"} />{l}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-1.5 items-center text-[12px]">
              <label className="flex items-center gap-1 text-muted">Failure category
                <select name={`category_${s.side}`} className="input" defaultValue={s.existing?.category ?? ""}>{CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </label>
            </div>
            <textarea name={`note_${s.side}`} className="input w-full mt-1.5" rows={2} placeholder="Note (what was wrong, why)" defaultValue={s.existing?.note ?? ""} aria-label={`Model ${s.side} note`} />
          </fieldset>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-2 text-[12px]">
        {sides.length === 2 && (
          <span className="flex items-center gap-2" role="radiogroup" aria-label="Preference">
            <span className="text-muted">Which is better? (optional)</span>
            {[["A", "Model A"], ["B", "Model B"], ["tie", "Tie"], ["", "No preference"]].map(([v, l]) => (
              <label key={v} className="flex items-center gap-1"><input type="radio" name="preference" value={v} defaultChecked={prefInit === v} />{l}</label>
            ))}
          </span>
        )}
        <button type="submit" className="btn btn-primary ml-auto" disabled={pending}>{pending ? "Saving…" : blind ? "Submit grades & reveal models" : "Save grades"}</button>
        {nextHref && <a className="btn" href={nextHref}>Next task (j) →</a>}
      </div>
      {state?.error && <p role="alert" className="text-bad text-[12px] mt-1">{state.error}</p>}
      <p className="text-[10px] text-muted mt-1">Keys: <kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd> verdict for the highlighted side · <kbd>a</kbd>/<kbd>b</kbd> switch side · <kbd>j</kbd>/<kbd>k</kbd> next/previous task.</p>
    </form>
  );
}
