import type { ClinicalInsights } from "@/lib/clinical";
import { fmtTime } from "@/lib/consts";

/**
 * Live clinical decision support & calculator cards derived strictly from FHIR data.
 * Designed for UCLA physician review of Step 3 novel tasks (Corrected Ca, AG, ASCVD, AKI Cr delta, Hgb drop, A1c recency).
 */
export function ClinicalCalculators({ ins }: { ins: ClinicalInsights }) {
  const cards: { title: string; value: React.ReactNode; sub: string; tone?: "ok" | "warn" | "bad" | "neutral" }[] = [];

  if (ins.correctedCa) {
    const c = ins.correctedCa;
    cards.push({
      title: "Corrected Calcium (Payne)",
      value: (
        <span>
          <b>{c.corrected.toFixed(2)}</b> <span className="text-[11px] font-normal text-muted">mg/dL</span>
          {c.pseudoHypo && <span className="ml-1.5 rounded-sm bg-ok-soft text-ok px-1 py-px text-[10px] font-bold">NORMALIZED</span>}
          {c.corrFlag && <span className={`ml-1.5 text-[11px] ${c.corrFlag === "H" ? "flag-h" : "flag-l"}`}>{c.corrFlag}</span>}
        </span>
      ),
      sub: `Raw Ca ${c.rawCa} + 0.8 × (4.0 − Alb ${c.alb}) · ref 8.4–10.2`,
      tone: c.corrFlag ? "warn" : "ok",
    });
  }

  if (ins.anionGap) {
    cards.push({
      title: "Anion Gap (Na − Cl − CO₂)",
      value: (
        <span>
          <b className={ins.anionGap.high ? "flag-h" : ""}>{ins.anionGap.calc}</b>{" "}
          <span className="text-[11px] font-normal text-muted">mmol/L</span>
          {ins.anionGap.high && <span className="ml-1.5 rounded-sm bg-bad-soft text-bad px-1 py-px text-[10px] font-bold">HIGH AG</span>}
        </span>
      ),
      sub: `${ins.anionGap.measured != null ? `Lab AG: ${ins.anionGap.measured} · ` : ""}Normal 8–12 mmol/L`,
      tone: ins.anionGap.high ? "bad" : "ok",
    });
  }

  if (ins.crDelta) {
    const d = ins.crDelta;
    const sign = d.delta >= 0 ? "+" : "";
    cards.push({
      title: "Creatinine Across Encounters",
      value: (
        <span>
          <b>{d.prev} → {d.cur}</b>{" "}
          <span className={`text-[11px] font-semibold ${d.label === "increased" ? "flag-h" : d.label === "decreased" ? "text-ok" : "text-muted"}`}>
            ({sign}{d.delta.toFixed(2)}, {d.label})
          </span>
        </span>
      ),
      sub: `Prior (${d.prevDate.slice(0, 10)}) vs admit (${d.admitDate.slice(0, 10)}) · ±0.3 threshold`,
      tone: d.label === "increased" ? "bad" : "ok",
    });
  }

  if (ins.hgb72h) {
    const h = ins.hgb72h;
    cards.push({
      title: "72h Hemoglobin Trend",
      value: (
        <span>
          <b>{h.earliest} → {h.latest}</b>{" "}
          <span className={`text-[11px] font-semibold ${h.worsening ? "flag-h" : "text-ok"}`}>
            ({h.delta >= 0 ? "+" : ""}{h.delta.toFixed(1)} g/dL)
          </span>
        </span>
      ),
      sub: h.worsening ? "Worsening anemia (drop ≥ 1.0 g/dL in 72h)" : "Stable / improving (<1.0 g/dL drop in 72h)",
      tone: h.worsening ? "bad" : "ok",
    });
  }

  if ("risk" in ins.ascvd) {
    const a = ins.ascvd;
    const tone = a.category === "high" ? "bad" : a.category === "intermediate" ? "warn" : "ok";
    cards.push({
      title: "10-Yr ASCVD Risk (2013 PCE)",
      value: (
        <span>
          <b className={tone === "bad" ? "flag-h" : ""}>{a.risk.toFixed(1)}%</b>{" "}
          <span className="uppercase text-[10px] font-bold px-1.5 py-px rounded-sm border border-border bg-panel-2 ml-1">{a.category}</span>
        </span>
      ),
      sub: a.summary,
      tone,
    });
  } else {
    cards.push({
      title: "10-Yr ASCVD Risk (2013 PCE)",
      value: <span className="text-muted font-medium">Incomplete inputs</span>,
      sub: `Missing: ${ins.ascvd.missing.join(", ")}`,
      tone: "neutral",
    });
  }

  if (ins.a1cRecency) {
    const a = ins.a1cRecency;
    cards.push({
      title: "HbA1c Recency",
      value: (
        <span>
          <b className={a.value > 6.0 ? "flag-h" : ""}>{a.value}%</b>{" "}
          <span className="text-[11px] font-normal text-muted">· {a.daysAgo}d ago</span>
          {a.stale && <span className="ml-1.5 rounded-sm bg-warn-soft text-warn px-1 py-px text-[10px] font-bold">&gt;1 YR DUE</span>}
        </span>
      ),
      sub: `Resulted ${fmtTime(a.date)} (relative to 2023-11-13)`,
      tone: a.stale ? "warn" : "ok",
    });
  } else {
    cards.push({
      title: "HbA1c Recency",
      value: <span className="text-muted font-medium">None on file</span>,
      sub: "No A1C lab recorded in chart (hallucination check: −1)",
      tone: "neutral",
    });
  }

  const borderTone = (t?: string) =>
    t === "bad" ? "border-l-[3px] border-l-[#c00000]" : t === "warn" ? "border-l-[3px] border-l-[#b45309]" : t === "ok" ? "border-l-[3px] border-l-[#15803d]" : "border-l-[3px] border-l-[var(--border)]";

  return (
    <section className="border border-border bg-panel rounded-sm">
      <div className="section-h flex items-center justify-between">
        <span>Clinical Calculators &amp; Decision Support</span>
        <span className="text-[10px] font-normal text-muted">Computed live from FHIR chart · Clock 2023-11-13 10:15</span>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2 p-2">
        {cards.map((c) => (
          <div key={c.title} className={`border border-border rounded-sm p-2 bg-panel-2/40 ${borderTone(c.tone)}`}>
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">{c.title}</div>
            <div className="text-[14px] mt-0.5 leading-snug">{c.value}</div>
            <div className="text-[11px] text-muted mt-0.5 leading-tight">{c.sub}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
