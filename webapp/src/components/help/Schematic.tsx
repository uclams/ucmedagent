/**
 * Wireframe drawings of each page with numbered callouts. Pure SVG coloured with the theme tokens, so the
 * drawings follow light and dark mode and stay readable at the help panel's width.
 */
export type SBox = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** panel = white card; bar = the app's top bar; tab / tabActive = chart activity tabs; button / primary / input = controls; soft = highlighted region; dark = identity banner. */
  kind?: "panel" | "bar" | "tab" | "tabActive" | "button" | "primary" | "input" | "soft" | "dark" | "ghost" | "outline";
  /** Small caption in the top-left corner. */
  label?: string;
  /** Centred text (controls, tabs). */
  text?: string;
  /** Grey placeholder text lines. */
  lines?: number;
  /** Table rows (the first row is drawn as a header). */
  rows?: number;
  /** Table columns. */
  cols?: number;
  /** Callout number, matched by the numbered steps. */
  n?: number;
  nAt?: "tl" | "tr" | "bl" | "br";
};

const FILL: Record<NonNullable<SBox["kind"]>, string> = {
  panel: "var(--panel)",
  bar: "var(--toolbar)",
  tab: "var(--panel-2)",
  tabActive: "var(--panel)",
  button: "var(--panel)",
  primary: "var(--accent)",
  input: "var(--panel)",
  soft: "var(--accent-soft)",
  dark: "var(--toolbar-2)",
  ghost: "none",
  outline: "none",
};

function Lines({ b, top }: { b: SBox; top: number }) {
  const widths = [0.88, 0.66, 0.78, 0.54, 0.72];
  const out = [];
  for (let i = 0; i < (b.lines ?? 0); i++) {
    const y = b.y + top + i * 7;
    if (y + 3 > b.y + b.h - 3) break;
    out.push(<rect key={i} x={b.x + 6} y={y} width={Math.max(8, (b.w - 12) * widths[i % widths.length])} height={3} rx={1.5} fill={b.kind === "dark" ? "rgba(255,255,255,.35)" : "var(--rule)"} />);
  }
  return <>{out}</>;
}

function TableRules({ b, top }: { b: SBox; top: number }) {
  const rows = b.rows ?? 0;
  const cols = b.cols ?? 0;
  const y0 = b.y + top;
  const h = b.y + b.h - y0;
  const rh = rows > 0 ? h / rows : 0;
  const out = [];
  if (rows > 0) out.push(<rect key="hdr" x={b.x + 0.5} y={y0} width={b.w - 1} height={rh} fill="var(--panel-2)" />);
  for (let i = 1; i < rows; i++) out.push(<line key={`r${i}`} x1={b.x} x2={b.x + b.w} y1={y0 + i * rh} y2={y0 + i * rh} stroke="var(--rule)" strokeWidth={1} />);
  for (let j = 1; j < cols; j++) {
    const x = b.x + (j * b.w) / cols;
    out.push(<line key={`c${j}`} x1={x} x2={x} y1={y0} y2={b.y + b.h} stroke="var(--rule)" strokeWidth={1} />);
  }
  // cell placeholders on body rows
  for (let i = 1; i < rows; i++) {
    for (let j = 0; j < Math.max(1, cols); j++) {
      const cw = b.w / Math.max(1, cols);
      out.push(
        <rect key={`p${i}-${j}`} x={b.x + j * cw + 5} y={y0 + i * rh + rh / 2 - 1.5} width={Math.max(4, cw * (j === 0 ? 0.55 : 0.35))} height={3} rx={1.5} fill="var(--rule)" />,
      );
    }
  }
  return <>{out}</>;
}

function TopBar({ b }: { b: SBox }) {
  const pills = [];
  for (let i = 0; i < 6; i++) pills.push(<rect key={i} x={b.x + 44 + i * 26} y={b.y + b.h / 2 - 2} width={20} height={4} rx={2} fill="rgba(255,255,255,.35)" />);
  const r = b.y + b.h / 2;
  return (
    <>
      <rect x={b.x + 6} y={b.y + b.h / 2 - 5} width={10} height={10} rx={2.5} fill="var(--accent)" />
      <rect x={b.x + 19} y={b.y + b.h / 2 - 2} width={20} height={4} rx={2} fill="rgba(255,255,255,.7)" />
      {pills}
      <circle cx={b.x + b.w - 34} cy={r} r={4.5} fill="none" stroke="rgba(255,255,255,.7)" strokeWidth={1} />
      <text x={b.x + b.w - 34} y={r + 2.6} fontSize={6.5} textAnchor="middle" fill="#fff" fontWeight={600}>?</text>
      <circle cx={b.x + b.w - 22} cy={r} r={4.5} fill="rgba(255,255,255,.25)" />
      <circle cx={b.x + b.w - 10} cy={r} r={4.5} fill="rgba(255,255,255,.35)" />
    </>
  );
}

function Callout({ b }: { b: SBox }) {
  const at = b.nAt ?? "tl";
  const cx = at.endsWith("r") ? b.x + b.w - 2 : b.x + 2;
  const cy = at.startsWith("b") ? b.y + b.h - 2 : b.y + 2;
  return (
    <g>
      <circle cx={cx} cy={cy} r={8.5} fill="var(--accent)" stroke="var(--panel)" strokeWidth={1.5} />
      <text x={cx} y={cy + 3.4} fontSize={9.5} fontWeight={700} textAnchor="middle" fill="#fff">
        {b.n}
      </text>
    </g>
  );
}

export function Schematic({ boxes, width = 400, height = 250, label }: { boxes: SBox[]; width?: number; height?: number; label: string }) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={label} style={{ display: "block", fontFamily: "inherit" }}>
      <rect x={0.5} y={0.5} width={width - 1} height={height - 1} rx={8} fill="var(--bg)" stroke="var(--border)" />
      {boxes.map((b, i) => {
        const kind = b.kind ?? "panel";
        const inverse = kind === "bar" || kind === "dark" || kind === "primary";
        const top = b.label ? 13 : 5;
        return (
          <g key={i}>
            {kind !== "ghost" && (
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={kind === "bar" ? 0 : kind === "tab" || kind === "tabActive" ? 3 : 4}
                fill={FILL[kind]}
                stroke={kind === "bar" || kind === "primary" || kind === "dark" ? "none" : kind === "soft" || kind === "outline" ? "var(--accent)" : "var(--border)"}
                strokeWidth={kind === "tabActive" || kind === "outline" ? 1.2 : 1}
                strokeDasharray={kind === "outline" ? "4 3" : undefined}
              />
            )}
            {kind === "tabActive" && <rect x={b.x + 3} y={b.y + b.h - 2} width={b.w - 6} height={2} rx={1} fill="var(--accent)" />}
            {kind === "bar" && <TopBar b={b} />}
            {b.label && (
              <text
                x={b.x + (b.n && (b.nAt ?? "tl") === "tl" ? 14 : 6)}
                y={b.y + 10}
                fontSize={8.5}
                fontWeight={600}
                fill={inverse ? "rgba(255,255,255,.85)" : "var(--muted)"}
              >
                {b.label}
              </text>
            )}
            {b.text && (
              <text
                x={b.x + b.w / 2}
                y={b.y + b.h / 2 + 2.9}
                fontSize={8}
                fontWeight={kind === "tabActive" || kind === "primary" ? 600 : 500}
                textAnchor="middle"
                fill={inverse ? "#fff" : kind === "tabActive" ? "var(--accent)" : "var(--muted)"}
              >
                {b.text}
              </text>
            )}
            {b.lines ? <Lines b={b} top={top} /> : null}
            {b.rows ? <TableRules b={b} top={b.label ? 13 : 0} /> : null}
          </g>
        );
      })}
      {boxes.filter((b) => b.n).map((b, i) => (
        <Callout key={`n${i}`} b={b} />
      ))}
    </svg>
  );
}
