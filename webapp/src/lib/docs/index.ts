import { ADMIN } from "./pages/admin";
import { CONCEPTS } from "./pages/concepts";
import { GUIDES } from "./pages/guides";
import { REFERENCE } from "./pages/reference";
import { START } from "./pages/start";
import { WORKFLOWS } from "./pages/workflows";
import type { DocGroup, DocIndexEntry, DocPage } from "./types";

/** Reading order of the documentation library: the sidebar, search and previous/next links all follow it. */
export const GROUPS: DocGroup[] = [
  { title: "Get started", pages: START },
  { title: "Concepts", pages: CONCEPTS },
  { title: "Page guides", pages: GUIDES },
  { title: "Workflows", pages: WORKFLOWS },
  { title: "For admins", pages: ADMIN },
  { title: "Reference", pages: REFERENCE },
];

export const PAGES: DocPage[] = GROUPS.flatMap((g) => g.pages);

export const docHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

export function findPage(slug: string): DocPage | undefined {
  return PAGES.find((p) => p.slug === slug);
}

export function neighbours(slug: string): { prev?: DocPage; next?: DocPage } {
  const i = PAGES.findIndex((p) => p.slug === slug);
  return { prev: i > 0 ? PAGES[i - 1] : undefined, next: i >= 0 && i < PAGES.length - 1 ? PAGES[i + 1] : undefined };
}

export function groupOf(slug: string): string {
  return GROUPS.find((g) => g.pages.some((p) => p.slug === slug))?.title ?? "";
}

/** Serialisable index for the client-side search (titles, summaries, keywords and section headings). */
export function searchIndex(): DocIndexEntry[] {
  return GROUPS.flatMap((g) =>
    g.pages.map((p) => ({
      slug: p.slug,
      title: p.title,
      group: g.title,
      summary: p.summary,
      keywords: p.keywords ?? "",
      sections: p.sections.map((s) => ({ id: s.id, title: s.title, keywords: s.keywords ?? "" })),
    })),
  );
}
