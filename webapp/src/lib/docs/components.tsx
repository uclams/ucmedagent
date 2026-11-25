import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CopyButton } from "./CopyButton";
import s from "./docs.module.css";

/** Building blocks for documentation pages. Keep pages to these so they read the same everywhere. */

export function Steps({ children }: { children: ReactNode }) {
  return <ol className={s.steps}>{children}</ol>;
}

export function Callout({ tone = "note", title, children }: { tone?: "note" | "tip" | "warn"; title?: string; children: ReactNode }) {
  const cls = tone === "tip" ? s.calloutTip : tone === "warn" ? s.calloutWarn : "";
  return (
    <div className={`${s.callout} ${cls}`} role="note">
      <svg className={s.calloutIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        {tone === "warn" ? (
          <>
            <path d="M12 3l9.5 17h-19L12 3z" strokeLinejoin="round" />
            <path d="M12 10v4M12 17.5v.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v6M12 7.5v.5" strokeLinecap="round" />
          </>
        )}
      </svg>
      <div className="min-w-0">
        {title && <div className={s.calloutTitle}>{title}</div>}
        {children}
      </div>
    </div>
  );
}

/**
 * A figure with a caption. Pass `src` (a file under public/docs, with its pixel size) for a screenshot,
 * or children (an SVG schematic or diagram). Screenshots must show synthetic patients only.
 */
export function Figure({
  caption,
  src,
  alt,
  width,
  height,
  children,
}: {
  caption?: ReactNode;
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  children?: ReactNode;
}) {
  return (
    <figure className={s.figure}>
      <div className={s.figureFrame}>
        {src ? <Image src={src} alt={alt ?? ""} width={width ?? 1200} height={height ?? 750} className="w-full h-auto rounded-md" /> : children}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export function Code({ children }: { children: ReactNode }) {
  return <code className={s.code}>{children}</code>;
}

export function CodeBlock({ children, copy = true }: { children: string; copy?: boolean }) {
  return (
    <div className={s.codeBlock}>
      <pre>{children}</pre>
      {copy && <CopyButton text={children} className={s.copy} />}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <span className="kbd">{children}</span>;
}

export function DL({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className={s.dl}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Table({ head, rows }: { head: ReactNode[]; rows: ReactNode[][] }) {
  return (
    <div className="card overflow-x-auto">
      <table className="tbl">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Link to another docs page by slug ("" is the Start here page), with an optional #anchor. */
export function DocLink({ to, children }: { to: string; children: ReactNode }) {
  const [slug, hash] = to.split("#");
  const href = `/docs${slug ? `/${slug}` : ""}${hash ? `#${hash}` : ""}`;
  return <Link href={href}>{children}</Link>;
}

/** Link into the app itself (a page of the workspace). */
export function AppLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href}>{children}</Link>;
}
