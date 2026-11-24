"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  ["/", "Overview"],
  ["/tasks", "Tasks"],
  ["/runs", "Trajectories"],
  ["/ehr", "Patient Lists"],
  ["/coverage", "Coverage"],
  ["/grade", "Grade"],
  ["/agreement", "Agreement"],
  ["/harm", "Harm Review"],
  ["/data", "Import / Export"],
] as const;

export default function Nav({ email }: { email: string }) {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("mab-theme") : null;
    if (saved === "dark" || saved === "light") {
      document.documentElement.setAttribute("data-theme", saved);
      setDark(saved === "dark");
    } else {
      document.documentElement.setAttribute("data-theme", "light");
      setDark(false);
    }
  }, []);

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("mab-theme", next);
    setDark(!dark);
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));

  return (
    <header className="sticky top-0 z-40 shadow-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5" style={{ background: "var(--toolbar)", color: "var(--toolbar-fg)" }}>
        <Link href="/" className="font-bold tracking-tight text-[14px] flex items-center gap-1.5 mr-1">
          <span className="inline-grid place-items-center h-5 w-5 rounded-xs bg-white text-[#0b2545] text-[11px] font-extrabold">M</span>
          <span>MedAgentBench</span>
          <span className="text-white/70 font-normal hidden xl:inline">UCLA Clinical Workstation</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-0.5 text-[12px]">
          {items.map(([href, label]) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`px-2.5 py-1 rounded-xs transition-colors ${
                  active ? "bg-white text-[#0b2545] font-bold shadow-2xs" : "text-white/90 hover:bg-white/15 font-medium"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-[11.5px]">
          <span
            className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-white/10 border border-white/20 font-mono text-[10.5px] text-white/90"
            title="Fixed benchmark simulation clock"
          >
            Clock: 2023-11-13 10:15
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-2 py-0.5 rounded-xs border border-white/30 text-white hover:bg-white/15 cursor-pointer font-medium"
            title="Switch light / dark clinical theme"
          >
            {dark ? "Light" : "Dark"}
          </button>
          <span className="hidden sm:inline text-white/85">{email}</span>
          <a href="/cdn-cgi/access/logout" className="px-2 py-0.5 rounded-xs border border-white/35 text-white hover:bg-white/15 font-medium">
            Log out
          </a>
        </div>
      </div>
    </header>
  );
}
