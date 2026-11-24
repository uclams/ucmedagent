/** Product mark: a rounded square with a pulse line. Pure SVG so it renders the same on the login page, nav and docs. */
export function LogoMark({ size = 22, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <rect width="24" height="24" rx="6" fill="var(--accent)" />
      <path d="M3.5 12.5h4l2-5 3.2 9.5 2.1-4.5h5.7" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ tone = "default", size = "md" }: { tone?: "default" | "inverse"; size?: "md" | "lg" }) {
  const sub = tone === "inverse" ? "text-white/60" : "text-muted";
  return (
    <span className={`inline-flex items-center gap-2 ${size === "lg" ? "text-[17px]" : "text-[13.5px]"}`}>
      <LogoMark size={size === "lg" ? 28 : 22} />
      <span className="font-semibold tracking-tight">MedAgentBench</span>
      <span className={`font-medium ${sub}`}>UCLA</span>
    </span>
  );
}
