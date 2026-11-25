import type { Metadata } from "next";
import type { ReactNode } from "react";
import { searchIndex } from "@/lib/docs";
import { DocsSidebar } from "./DocsSidebar";

export const metadata: Metadata = { title: "Docs" };

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[232px_minmax(0,1fr)] gap-x-10 gap-y-6 pt-2 pb-16">
      <aside className="min-w-0">
        <DocsSidebar index={searchIndex()} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
