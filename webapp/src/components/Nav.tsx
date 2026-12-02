"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/brand/Logo";
import HelpButton from "@/components/help/HelpButton";

const items = [
  ["/", "Overview"],
  ["/results", "Study results"],
  ["/visuals", "Paper figures"],
  ["/keyfindings", "Key findings"],
  ["/tasks", "Tasks"],
  ["/runs", "Trajectories"],
  ["/ehr", "Patient Lists"],
  ["/grade", "Grade"],
  ["/agreement", "Agreement"],
  ["/harm", "Harm Review"],
  ["/coverage", "Coverage"],
  ["/data", "Import / Export"],
  ["/docs", "Docs"],
] as const;

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.getAttribute("data-theme") === "dark"), []);
  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("mab-theme", next);
    } catch {}
    setDark(!dark);
  }
  return (
    <button
      type="button"
      onClick={toggle}
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
      className="h-7 w-7 grid place-items-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        )}
      </svg>
      <span className="sr-only">{dark ? "Light theme" : "Dark theme"}</span>
    </button>
  );
}

function UserMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const initials = email.split("@")[0].replace(/[^a-z]/gi, "").slice(0, 2).toUpperCase() || "?";
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={email}
        className="h-7 w-7 grid place-items-center rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold cursor-pointer"
      >
        {initials}
        <span className="sr-only">Account menu for {email}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-9 w-64 rounded-lg border border-border bg-panel text-fg py-1 z-50"
          style={{ boxShadow: "var(--shadow-lg)" }}
        >
          <div className="px-3 py-2 border-b border-rule">
            <div className="text-[11px] text-muted">Signed in as</div>
            <div className="text-[12.5px] font-medium truncate">{email}</div>
          </div>
          <Link role="menuitem" href="/account" className="block px-3 py-1.5 text-[12.5px] hover:bg-panel-2">
            Account &amp; security
          </Link>
          <Link role="menuitem" href="/docs" className="block px-3 py-1.5 text-[12.5px] hover:bg-panel-2">
            Documentation
          </Link>
          <form action="/auth/signout" method="post" className="border-t border-rule mt-1 pt-1">
            <button role="menuitem" type="submit" className="w-full text-left px-3 py-1.5 text-[12.5px] hover:bg-panel-2 cursor-pointer">
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function Nav({ email }: { email: string }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));

  return (
    <header className="sticky top-0 z-40" style={{ background: "var(--toolbar)", color: "var(--toolbar-fg)" }}>
      <div className="flex items-center gap-4 h-11 px-3">
        <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="MedAgentBench home">
          <LogoMark size={22} />
          <span className="text-[13.5px] font-semibold tracking-tight">MedAgentBench</span>
          <span className="text-[13.5px] font-medium text-white/50 hidden sm:inline">UCLA</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5 overflow-x-auto min-w-0 [scrollbar-width:none]">
          {items.map(([href, label]) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`h-7 px-2.5 inline-flex items-center rounded-md text-[12.5px] whitespace-nowrap transition-colors ${
                  active ? "bg-white/[0.14] text-white font-medium" : "text-white/70 hover:text-white hover:bg-white/[0.07]"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          <span
            className="hidden lg:inline-flex items-center h-6 px-2 rounded-md border border-white/15 mono text-[11px] text-white/70"
            title="Fixed benchmark clock: every task treats this as 'now'"
          >
            2023-11-13 10:15
          </span>
          <HelpButton />
          <ThemeToggle />
          <UserMenu email={email} />
        </div>
      </div>
    </header>
  );
}
