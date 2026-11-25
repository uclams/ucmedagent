import { Wordmark } from "@/components/brand/Logo";

export function AuthShell({
  title,
  sub,
  eyebrow,
  progress,
  children,
  footer,
  wide = false,
}: {
  title: string;
  sub?: React.ReactNode;
  eyebrow?: string;
  progress?: { step: number; of: number };
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`w-full ${wide ? "max-w-[460px]" : "max-w-[400px]"}`}>
      <div className="mb-6 flex justify-center">
        <Wordmark size="lg" />
      </div>
      <div className="card px-6 py-7 sm:px-8" style={{ boxShadow: "var(--shadow-sm)" }}>
        {progress && (
          <div className="mb-5" aria-label={`Step ${progress.step} of ${progress.of}`}>
            <div className="flex gap-1.5" aria-hidden>
              {Array.from({ length: progress.of }, (_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i < progress.step ? "bg-accent" : "bg-border"}`} />
              ))}
            </div>
          </div>
        )}
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-[20px] font-semibold tracking-tight text-fg">{title}</h1>
        {sub && <div className="mt-1.5 text-[13px] text-muted leading-relaxed">{sub}</div>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-5 px-2 text-center text-[12px] text-muted leading-relaxed">{footer}</div>}
    </div>
  );
}

export function Alert({ tone, children }: { tone: "error" | "notice" | "success"; children: React.ReactNode }) {
  const cls = tone === "error" ? "bg-bad-soft text-bad" : tone === "success" ? "bg-ok-soft text-ok" : "bg-accent-soft text-accent";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`mb-5 rounded-md px-3 py-2.5 text-[12.5px] leading-snug ${cls}`}>
      {children}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[12.5px] font-medium text-fg mb-1.5">{label}</span>
      {children}
      {hint && <span className="block mt-1.5 text-[11.5px] text-muted">{hint}</span>}
    </label>
  );
}
