"use client";
import { useRouter } from "next/navigation";

/** Table row that opens `href` on click (links inside the row still work on their own). */
export function RowLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <tr className={`cursor-pointer ${className ?? ""}`}
      onClick={(e) => { if ((e.target as HTMLElement).closest("a,button,input,select")) return; router.push(href); }}>
      {children}
    </tr>
  );
}
