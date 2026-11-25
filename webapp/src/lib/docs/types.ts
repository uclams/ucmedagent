import type { ReactNode } from "react";

/** One section of a docs page: becomes an <h2 id> and an entry in "On this page" and in search. */
export type DocSection = { id: string; title: string; body: ReactNode; keywords?: string };

export type DocPage = {
  /** Path under /docs; "" is the Start here page at /docs. */
  slug: string;
  title: string;
  /** One sentence shown under the title, in search results and in the sidebar's tooltip. */
  summary: string;
  keywords?: string;
  sections: DocSection[];
};

export type DocGroup = { title: string; pages: DocPage[] };

/** Plain, serialisable index used by the client-side search. */
export type DocIndexEntry = { slug: string; title: string; group: string; summary: string; keywords: string; sections: { id: string; title: string; keywords: string }[] };
