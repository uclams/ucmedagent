"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { helpFor } from "./registry";

/** "?" button in the top bar. Opens a side panel with help for the current page; "?" on the keyboard toggles it. */
export default function HelpButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const entry = helpFor(pathname);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable);
      if (e.key === "?" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) panel.current?.focus();
    else if (document.activeElement && panel.current?.contains(document.activeElement)) button.current?.focus();
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="help-panel"
        title="Help for this page (?)"
        className="h-7 w-7 grid place-items-center rounded-full border border-white/25 text-white/90 hover:bg-white/10 hover:text-white text-[13px] font-semibold cursor-pointer"
      >
        ?
        <span className="sr-only">Help for this page</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50" role="presentation">
          <div className="absolute inset-0 bg-black/25" onClick={() => setOpen(false)} aria-hidden />
          <div
            id="help-panel"
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            className="absolute right-0 top-0 h-full w-full max-w-[440px] bg-panel text-fg border-l border-border flex flex-col outline-none"
            style={{ boxShadow: "var(--shadow-lg)" }}
          >
            <div className="flex items-center gap-2 px-4 h-12 border-b border-border">
              <span className="eyebrow">Help</span>
              <h2 id="help-title" className="text-[14px] font-semibold">{entry.title}</h2>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm ml-auto" aria-label="Close help">
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 text-[13px]">
              <p className="text-fg">{entry.summary}</p>
              {entry.visual}
              {entry.steps.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-1.5">What to do</h3>
                  <ol className="list-decimal pl-5 space-y-1.5">
                    {entry.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </section>
              )}
              {entry.tips && entry.tips.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-1.5">Tips</h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-muted">
                    {entry.tips.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
            <div className="px-4 h-12 border-t border-border flex items-center justify-between text-[12px]">
              <Link href={entry.docs} className="link" onClick={() => setOpen(false)}>
                Open the full guide
              </Link>
              <span className="text-muted">
                Press <span className="kbd">?</span> to toggle
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
