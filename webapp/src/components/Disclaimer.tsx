export default function Disclaimer() {
  return (
    <div
      role="note"
      className="fixed bottom-0 inset-x-0 z-30 h-7 px-3 flex items-center justify-center gap-1.5 text-[11px] text-muted border-t border-border bg-panel/95 backdrop-blur"
    >
      <span className="dot" style={{ background: "var(--warn)" }} aria-hidden />
      Research prototype for the MedAgentBench study. Not affiliated with UCLA Health or Epic Systems. De-identified and synthetic data only.
    </div>
  );
}
