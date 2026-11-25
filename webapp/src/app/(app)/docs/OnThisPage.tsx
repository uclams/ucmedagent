"use client";
import { useEffect, useState } from "react";
import s from "@/lib/docs/docs.module.css";

/** "On this page" list for wide screens; highlights the section being read. */
export function OnThisPage({ sections }: { sections: { id: string; title: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let cur = sections[0]?.id ?? "";
      for (const x of sections) {
        const el = document.getElementById(x.id);
        if (el && el.getBoundingClientRect().top < 120) cur = x.id;
      }
      setActive(cur);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sections]);

  if (sections.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-[60px]">
      <div className="eyebrow mb-2">On this page</div>
      <ul className="space-y-0.5">
        {sections.map((x) => (
          <li key={x.id}>
            <a href={`#${x.id}`} className={`${s.tocLink} ${active === x.id ? s.tocLinkActive : ""}`}>
              {x.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
