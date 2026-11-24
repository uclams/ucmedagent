export default function Disclaimer() {
  return (
    <div role="note" className="fixed bottom-0 inset-x-0 z-50 px-3 py-1 text-[11px] text-center border-t"
      style={{ background: "var(--warn-soft)", color: "var(--warn)", borderColor: "var(--border)" }}>
      Research prototype for MedAgentBench evaluation — not affiliated with UCLA Health or Epic Systems. De-identified data.
    </div>
  );
}
