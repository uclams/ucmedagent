"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { DocIndexEntry } from "@/lib/docs/types";
import s from "@/lib/docs/docs.module.css";

const href = (slug: string, hash?: string) => `${slug ? `/docs/${slug}` : "/docs"}${hash ? `#${hash}` : ""}`;

function search(index: DocIndexEntry[], q: string) {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const out: { page: DocIndexEntry; score: number; sections: DocIndexEntry["sections"] }[] = [];
  for (const page of index) {
    const head = `${page.title} ${page.summary}`.toLowerCase();
    const hay = [head, page.keywords, page.group, ...page.sections.map((x) => `${x.title} ${x.keywords}`)].join(" ").toLowerCase();
    if (!tokens.every((t) => hay.includes(t))) continue;
    const sections = page.sections.filter((x) => tokens.some((t) => `${x.title} ${x.keywords}`.toLowerCase().includes(t)));
    const score = tokens.reduce((a, t) => a + (page.title.toLowerCase().includes(t) ? 5 : 0) + (head.includes(t) ? 2 : 0), 0) + sections.length;
    out.push({ page, score, sections });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 14);
}

/** Left sidebar of the docs: search box (press /) and the grouped page list. */
export function DocsSidebar({ index }: { index: DocIndexEntry[] }) {
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useMemo(() => search(index, q), [index, q]);
  const current = pathname.replace(/^\/docs\/?/, "").replace(/\/$/, "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable);
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen(true);
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const groups = useMemo(() => {
    const m = new Map<string, DocIndexEntry[]>();
    for (const p of index) (m.get(p.group) ?? m.set(p.group, []).get(p.group)!).push(p);
    return [...m.entries()];
  }, [index]);

  return (
    <nav aria-label="Documentation" className="lg:sticky lg:top-[60px] lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto lg:pr-2">
      <div className="relative">
        <input
          ref={input}
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          placeholder="Search docs"
          aria-label="Search documentation"
          className="input input-lg w-full"
          style={{ paddingRight: 32 }}
        />
        <span className="kbd absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden>
          /
        </span>
      </div>

      {/* .btn is unlayered CSS, so it would beat a utility like lg:hidden on the same element: hide the wrapper instead. */}
      <div className="mt-2 lg:hidden">
        <button type="button" className="btn btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Hide pages" : "Browse pages"}
        </button>
      </div>

      <div className={`${open || q ? "block" : "hidden"} lg:block mt-3`}>
        {q ? (
          results.length === 0 ? (
            <p className="text-[12.5px] text-muted px-1">No pages match “{q}”.</p>
          ) : (
            <ul className="space-y-2" aria-label="Search results">
              {results.map(({ page, sections }) => (
                <li key={page.slug}>
                  <Link href={href(page.slug)} className={s.sidebarLink} onClick={() => setQ("")}>
                    <span className="block text-fg font-medium">{page.title}</span>
                    <span className="block text-[11.5px]">{page.group}</span>
                  </Link>
                  {sections.length > 0 && (
                    <ul className="ml-3 border-l border-rule pl-1">
                      {sections.slice(0, 4).map((x) => (
                        <li key={x.id}>
                          <Link href={href(page.slug, x.id)} className={s.sidebarLink} onClick={() => setQ("")}>
                            {x.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="space-y-5">
            {groups.map(([group, pages]) => (
              <div key={group}>
                <div className="eyebrow px-2.5 mb-1">{group}</div>
                <ul>
                  {pages.map((p) => {
                    const active = current === p.slug;
                    return (
                      <li key={p.slug}>
                        <Link
                          href={href(p.slug)}
                          aria-current={active ? "page" : undefined}
                          title={p.summary}
                          className={`${s.sidebarLink} ${active ? s.sidebarLinkActive : ""}`}
                        >
                          {p.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
