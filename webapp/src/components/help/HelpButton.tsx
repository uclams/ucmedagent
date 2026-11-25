"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { helpFor, type HelpEntry } from "./registry";
import s from "@/lib/docs/docs.module.css";

const HINT_KEY = "mab-help-hint-seen";
const markHintSeen = () => {
  try {
    localStorage.setItem(HINT_KEY, "1");
  } catch {}
};

/**
 * "?" button in the top bar. Opens a side panel with help for the current page (and chart tab).
 * The "?" key toggles it from anywhere except text fields; Escape closes it.
 */
export default function HelpButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [entry, setEntry] = useState<HelpEntry>(() => helpFor(pathname));
  const [hint, setHint] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Re-read the search string each time the panel opens, so chart tabs (?tab=…) get their own help.
  const show = (next: boolean) => {
    if (next) setEntry(helpFor(window.location.pathname, window.location.search));
    setOpen(next);
    if (next) dismissHint();
  };

  function dismissHint() {
    setHint(false);
    markHintSeen();
  }

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    try {
      if (!localStorage.getItem(HINT_KEY)) setHint(true);
    } catch {}
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable);
      if (e.key === "?" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setEntry(helpFor(window.location.pathname, window.location.search));
        setOpen((o) => !o);
        setHint(false);
        markHintSeen();
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  return (
    <span className="relative inline-flex">
      <button
        ref={button}
        type="button"
        onClick={() => show(!open)}
        aria-expanded={open}
        aria-controls="help-panel"
        title="Help for this page (?)"
        className="h-7 w-7 grid place-items-center rounded-full border border-white/25 text-white/90 hover:bg-white/10 hover:text-white text-[13px] font-semibold cursor-pointer"
      >
        ?<span className="sr-only">Help for this page</span>
      </button>

      {hint && !open && (
        <div
          role="status"
          className="absolute right-0 top-9 z-50 w-60 rounded-lg border border-border bg-panel text-fg p-3 text-[12.5px] leading-snug"
          style={{ boxShadow: "var(--shadow-lg)" }}
        >
          <div className="font-semibold mb-0.5">New to MedAgentBench?</div>
          <p className="text-muted">Click ? (or press the ? key) on any page for a short guide to that page.</p>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => show(true)}>
              Show me
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={dismissHint}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50" role="presentation">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} aria-hidden />
          <div
            id="help-panel"
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            className="absolute right-0 top-0 h-full w-full max-w-[500px] bg-panel text-fg border-l border-border flex flex-col outline-none"
            style={{ boxShadow: "var(--shadow-lg)" }}
          >
            <div className="flex items-center gap-2 px-4 h-12 border-b border-border shrink-0">
              <span className="badge badge-accent">Help</span>
              <h2 id="help-title" className="text-[14px] font-semibold truncate">
                {entry.title}
              </h2>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm ml-auto" aria-label="Close help">
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 text-[13px] leading-relaxed">
              <p className="text-[13.5px]">{entry.summary}</p>

              {entry.visual && (
                <figure>
                  <div className="rounded-lg border border-border bg-panel p-2">{entry.visual}</div>
                  <figcaption className="mt-1 text-[11.5px] text-muted">Numbers match the steps below.</figcaption>
                </figure>
              )}

              {entry.steps.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-2">What to do</h3>
                  <ol className="space-y-2.5">
                    {entry.steps.map((st, i) => (
                      <li key={i} className={s.helpStep}>
                        {st.n ? <span className={s.helpNum}>{st.n}</span> : <span className={s.helpDot} aria-hidden />}
                        <span className="min-w-0">{st.text}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {entry.tips && entry.tips.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-2">Tips</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-muted">
                    {entry.tips.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </section>
              )}

              {entry.related && entry.related.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-2">Related</h3>
                  <ul className="space-y-1">
                    {entry.related.map((r) => (
                      <li key={r.href}>
                        <Link className="link" href={r.href} onClick={() => setOpen(false)}>
                          {r.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="rounded-lg border border-border bg-panel-2 px-3 py-2.5 text-[12.5px]">
                New here? Start with the{" "}
                <Link className="link" href="/docs/quick-start" onClick={() => setOpen(false)}>
                  10-minute tour
                </Link>
                .
              </div>
            </div>

            <div className="px-4 h-12 border-t border-border flex items-center justify-between text-[12.5px] shrink-0">
              <Link href={entry.docs} className="btn btn-sm" onClick={() => setOpen(false)}>
                Open the full guide
              </Link>
              <span className="text-muted">
                <span className="kbd">?</span> toggles · <span className="kbd">Esc</span> closes
              </span>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}
