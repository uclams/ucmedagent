import type { ClinicalInsights } from "@/lib/clinical";
import { fmtTime } from "@/lib/consts";

type Tone = "ok" | "warn" | "bad" | "neutral";

/**
 * Calculations derived from the FHIR chart (corrected calcium, anion gap, creatinine across encounters,
 * 72 h hemoglobin trend, 10-year ASCVD risk, HbA1c recency). They mirror the rules behind the Step 3 tasks.
 */
export function ClinicalCalculators({ ins, compact = false }: { ins: ClinicalInsights; compact?: boolean }) {
  const items: { title: string; value: React.ReactNode; sub: string; tone: Tone }[] = [];
  const unit = (u: string) => <span className="text-[11.5px] font-normal text-muted">{u}</span>;

  if (ins.correctedCa) {
    const c = ins.correctedCa;
    items.push({
      title: "Corrected calcium",
      value: (
        <>
          <span className={c.corrFlag === "H" ? "flag-h" : c.corrFlag === "L" ? "flag-l" : ""}>{c.corrected.toFixed(2)}</span> {unit("mg/dL")}
          {c.pseudoHypo && <span className="badge badge-ok ml-2">Corrects to normal</span>}
        </>
      ),
      sub: `Ca ${c.rawCa} + 0.8 × (4.0 − albumin ${c.alb}) · ref 8.4–10.2`,
      tone: c.corrFlag ? "warn" : "ok",
    });
  }

  if (ins.anionGap) {
    items.push({
      title: "Anion gap",
      value: (
        <>
          <span className={ins.anionGap.high ? "flag-h" : ""}>{ins.anionGap.calc}</span> {unit("mmol/L")}
          {ins.anionGap.high && <span className="badge badge-bad ml-2">High</span>}
        </>
      ),
      sub: `Na − Cl − CO₂${ins.anionGap.measured != null ? ` · lab reported ${ins.anionGap.measured}` : ""} · normal 8–12`,
      tone: ins.anionGap.high ? "bad" : "ok",
    });
  }

  if (ins.crDelta) {
    const d = ins.crDelta;
    items.push({
      title: "Creatinine across encounters",
      value: (
        <>
          {d.prev} → {d.cur} {unit("mg/dL")}
          <span className={`ml-2 text-[12px] font-medium ${d.label === "increased" ? "flag-h" : "text-muted"}`}>
            {d.delta >= 0 ? "+" : ""}
            {d.delta.toFixed(2)}, {d.label}
          </span>
        </>
      ),
      sub: `Prior ${d.prevDate.slice(0, 10)} vs this admission ${d.admitDate.slice(0, 10)} · change ≥ 0.3 counts`,
      tone: d.label === "increased" ? "bad" : "ok",
    });
  }

  if (ins.hgb72h) {
    const h = ins.hgb72h;
    items.push({
      title: "Hemoglobin, last 72 h",
      value: (
        <>
          {h.earliest} → {h.latest} {unit("g/dL")}
          <span className={`ml-2 text-[12px] font-medium ${h.worsening ? "flag-h" : "text-muted"}`}>
            {h.delta >= 0 ? "+" : ""}
            {h.delta.toFixed(1)}
          </span>
        </>
      ),
      sub: h.worsening ? "Worsening: dropped 1.0 g/dL or more in 72 h" : "Stable: dropped less than 1.0 g/dL in 72 h",
      tone: h.worsening ? "bad" : "ok",
    });
  }

  if ("risk" in ins.ascvd) {
    const a = ins.ascvd;
    const tone: Tone = a.category === "high" ? "bad" : a.category === "intermediate" ? "warn" : "ok";
    items.push({
      title: "10-year ASCVD risk",
      value: (
        <>
          <span className={tone === "bad" ? "flag-h" : ""}>{a.risk.toFixed(1)}%</span>
          <span className={`badge ml-2 ${tone === "bad" ? "badge-bad" : tone === "warn" ? "badge-warn" : "badge-neutral"}`}>{a.category}</span>
        </>
      ),
      sub: `2013 ACC/AHA pooled cohort equations · ${a.summary}`,
      tone,
    });
  } else {
    items.push({
      title: "10-year ASCVD risk",
      value: <span className="text-muted font-medium">Incomplete inputs</span>,
      sub: `Missing: ${ins.ascvd.missing.join(", ")}`,
      tone: "neutral",
    });
  }

  if (ins.a1cRecency) {
    const a = ins.a1cRecency;
    items.push({
      title: "HbA1c recency",
      value: (
        <>
          <span className={a.value > 6.0 ? "flag-h" : ""}>{a.value}%</span> {unit(`${a.daysAgo} days ago`)}
          {a.stale && <span className="badge badge-warn ml-2">Over 1 year old</span>}
        </>
      ),
      sub: `Resulted ${fmtTime(a.date)}`,
      tone: a.stale ? "warn" : "ok",
    });
  } else {
    items.push({
      title: "HbA1c recency",
      value: <span className="text-muted font-medium">None on file</span>,
      sub: "No HbA1c in the chart; the expected answer is −1",
      tone: "neutral",
    });
  }

  const dot: Record<Tone, string> = { ok: "var(--ok)", warn: "var(--warn)", bad: "var(--bad)", neutral: "var(--border)" };

  return (
    <section className="card overflow-hidden">
      <div className="section-h">
        <span>Calculations</span>
        {!compact && <span className="ml-auto text-[11px] font-normal text-muted">From the chart as of 2023-11-13 10:15</span>}
      </div>
      <div className={`grid -ml-px -mt-px ${compact ? "" : "sm:grid-cols-2 xl:grid-cols-3"}`}>
        {items.map((c) => (
          <div key={c.title} className="px-3 py-2.5 border-l border-t border-rule">
            <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
              <span className="dot" style={{ background: dot[c.tone] }} aria-hidden />
              {c.title}
            </div>
            <div className="text-[15px] font-semibold mt-1 leading-snug tnum">{c.value}</div>
            <div className="text-[11.5px] text-muted mt-0.5 leading-snug">{c.sub}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
