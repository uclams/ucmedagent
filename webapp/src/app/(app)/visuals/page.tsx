import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { figureUrl, paperFigures } from "@/lib/paper-figures";

export const metadata = { title: "Paper figures" };

export default function Visuals() {
  return <div className="mx-auto max-w-6xl space-y-5">
    <PageTitle title="Paper figures" sub="Download a 300 dpi PNG for the draft, an editable vector SVG, or the underlying counts as a CSV.">
      <a className="btn btn-primary" href="/api/figures/paper-figures.zip">Download all figures (.zip)</a>
      <Link className="btn" href="/results">Study results</Link>
      <Link className="btn" href="/keyfindings">Key findings</Link>
    </PageTitle>
    <div className="grid items-start gap-5 lg:grid-cols-[195px_minmax(0,1fr)]">
      <nav aria-label="Paper figures" className="card p-3 lg:sticky lg:top-14">
        {Array.from(new Set(paperFigures.map(f => f.section))).map(section =>
          <div key={section} className="mb-3 last:mb-0"><h2 className="mb-1 text-xs font-semibold text-muted">{section}</h2>
            {paperFigures.filter(f => f.section === section).map(f =>
              <a key={f.id} href={`#${f.id}`} className="block rounded px-1 py-1 text-sm hover:bg-panel-2 hover:underline">{f.title}</a>)}
          </div>)}
      </nav>
      <div className="min-w-0 space-y-5">{paperFigures.map((f,i) =>
        <figure id={f.id} key={f.id} className="card scroll-mt-16 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule p-4">
            <h2 className="text-base font-semibold">{f.title}</h2>
            <div className="flex gap-2">{["png","svg","csv"].map(ext =>
              <a className="btn btn-sm" key={ext} href={figureUrl(f.id, ext)} aria-label={`Download ${f.title} as ${ext.toUpperCase()}`}>{ext.toUpperCase()}</a>)}</div>
          </div>
          {/* The authenticated image route must receive the viewer's cookies directly. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={figureUrl(f.id, "png") + "?preview=1"} alt={f.alt} loading={i === 0 ? "eager" : "lazy"}
            className="block h-auto w-full bg-white" />
          <figcaption className="border-t border-rule p-4 text-sm"><p>{f.detail}</p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{f.links.map(([label,href]) =>
              <Link key={href} className="link" href={href}>{label}</Link>)}</div>
          </figcaption>
        </figure>)}</div>
    </div>
  </div>;
}
