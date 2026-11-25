import Link from "next/link";
import { docHref, groupOf, neighbours } from "@/lib/docs";
import type { DocPage } from "@/lib/docs/types";
import s from "@/lib/docs/docs.module.css";
import { OnThisPage } from "./OnThisPage";

/** Renders one documentation page: header, sections, previous/next, and "On this page". */
export function DocArticle({ page }: { page: DocPage }) {
  const { prev, next } = neighbours(page.slug);
  return (
    <div className="grid xl:grid-cols-[minmax(0,720px)_190px] gap-x-12">
      <article className="min-w-0">
        <div className="eyebrow">{groupOf(page.slug)}</div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight mt-1">{page.title}</h1>
        <p className="text-[15px] text-muted mt-2">{page.summary}</p>
        <div className={`${s.prose} mt-8`}>
          {page.sections.map((sec) => (
            <section key={sec.id} aria-labelledby={sec.id}>
              <h2 id={sec.id}>
                <a href={`#${sec.id}`} className={s.anchor}>
                  {sec.title}
                </a>
              </h2>
              {sec.body}
            </section>
          ))}
        </div>
        <div className="mt-12 pt-6 border-t border-border grid sm:grid-cols-2 gap-3">
          {prev ? (
            <Link href={docHref(prev.slug)} className={s.pager}>
              <span className="text-[11.5px] text-muted">Previous</span>
              <span className="text-[13.5px] font-medium text-fg truncate">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={docHref(next.slug)} className={`${s.pager} sm:text-right`}>
              <span className="text-[11.5px] text-muted">Next</span>
              <span className="text-[13.5px] font-medium text-fg truncate">{next.title}</span>
            </Link>
          )}
        </div>
      </article>
      <aside className="hidden xl:block">
        <OnThisPage sections={page.sections.map(({ id, title }) => ({ id, title }))} />
      </aside>
    </div>
  );
}
