"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type ChartSearchItem = { label: string; detail: string; kind: string; tab: string; q?: string };

/** Storyboard chart search: type to find a lab, vital, medication, problem or order and jump to it. */
export function ChartSearch({ mrn, items }: { mrn: string; items: ChartSearchItem[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLInputElement>(null);

  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return items.filter((i) => i.label.toLowerCase().includes(t) || i.detail.toLowerCase().includes(t) || i.kind.toLowerCase().includes(t)).slice(0, 8);
  }, [q, items]);

  function go(i: ChartSearchItem) {
    const u = new URLSearchParams({ tab: i.tab, days: "all" });
    if (i.q) u.set("q", i.q);
    setQ("");
    router.push(`/ehr/${mrn}?${u}`);
  }

  return (
    <div className="relative">
      <svg className="absolute left-2 top-1/2 -translate-y-1/2 text-subtle" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <input
        ref={box}
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, hits.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && hits[active]) {
            e.preventDefault();
            go(hits[active]);
          } else if (e.key === "Escape") {
            setQ("");
          }
        }}
        placeholder="Search this chart"
        aria-label="Search this chart"
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls="chart-search-results"
        className="input w-full !pl-7"
      />
      {hits.length > 0 && (
        <ul
          id="chart-search-results"
          role="listbox"
          className="absolute z-30 left-0 right-0 mt-1 rounded-md border border-border bg-panel py-1 max-h-72 overflow-auto"
          style={{ boxShadow: "var(--shadow-lg)" }}
        >
          {hits.map((h, i) => (
            <li key={`${h.kind}-${h.label}-${i}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(h)}
                className={`w-full text-left px-2.5 py-1.5 text-[12px] cursor-pointer ${i === active ? "bg-accent-soft" : ""}`}
              >
                <div className="flex items-baseline gap-2">
                  <span className="font-medium text-fg truncate">{h.label}</span>
                  <span className="ml-auto text-[10.5px] text-subtle shrink-0">{h.kind}</span>
                </div>
                <div className="text-[11.5px] text-muted truncate">{h.detail}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim() && hits.length === 0 && (
        <div className="absolute z-30 left-0 right-0 mt-1 rounded-md border border-border bg-panel px-2.5 py-2 text-[12px] text-muted" style={{ boxShadow: "var(--shadow-lg)" }}>
          Nothing in this chart matches “{q.trim()}”.
        </div>
      )}
    </div>
  );
}

/** Back / forward buttons for chart navigation, like the workspace arrows in a clinical record. */
export function HistoryArrows() {
  const router = useRouter();
  const cls = "h-7 w-7 grid place-items-center rounded-md text-muted hover:text-fg hover:bg-panel-2 cursor-pointer";
  return (
    <div className="flex items-center">
      <button type="button" className={cls} onClick={() => router.back()} title="Back" aria-label="Back">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <button type="button" className={cls} onClick={() => router.forward()} title="Forward" aria-label="Forward">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
    </div>
  );
}
