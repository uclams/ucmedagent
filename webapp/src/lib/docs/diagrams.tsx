/** Explanatory diagrams for the docs. SVG on the theme tokens so they work in light and dark mode. */

type NodeProps = { x: number; y: number; w: number; h: number; title: string; sub?: string; tone?: "panel" | "accent" | "muted" | "ok" | "warn" };

function Node({ x, y, w, h, title, sub, tone = "panel" }: NodeProps) {
  const fill = tone === "accent" ? "var(--accent-soft)" : tone === "ok" ? "var(--ok-soft)" : tone === "warn" ? "var(--warn-soft)" : tone === "muted" ? "var(--panel-2)" : "var(--panel)";
  const stroke = tone === "accent" ? "var(--accent)" : "var(--border)";
  const ink = tone === "accent" ? "var(--accent)" : tone === "ok" ? "var(--ok)" : tone === "warn" ? "var(--warn)" : "var(--fg)";
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={fill} stroke={stroke} />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 3 : h / 2 + 4)} fontSize={12} fontWeight={600} textAnchor="middle" fill={ink}>
        {title}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 12} fontSize={10.5} textAnchor="middle" fill="var(--muted)">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Each diagram passes its own marker id so several diagrams can share a page without duplicate ids. */
function Arrow({ m, d, label, lx, ly, dashed }: { m: string; d: string; label?: string; lx?: number; ly?: number; dashed?: boolean }) {
  return (
    <g>
      <path d={d} fill="none" stroke="var(--muted)" strokeWidth={1.4} markerEnd={`url(#${m})`} strokeDasharray={dashed ? "4 3" : undefined} />
      {label && (
        <text x={lx} y={ly} fontSize={10.5} textAnchor="middle" fill="var(--muted)">
          {label}
        </text>
      )}
    </g>
  );
}

function Defs({ m }: { m: string }) {
  return (
    <defs>
      <marker id={m} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0L10 5L0 10z" fill="var(--muted)" />
      </marker>
    </defs>
  );
}

const Note = ({ x, y, children, anchor = "start" }: { x: number; y: number; children: string; anchor?: "start" | "middle" | "end" }) => (
  <text x={x} y={y} fontSize={10.5} textAnchor={anchor} fill="var(--muted)">
    {children}
  </text>
);

/** How one run works: prompt → model → GET/POST/FINISH → FHIR server / recorded orders → grader. */
export function AgentLoopDiagram() {
  const m = "arw-loop";
  return (
    <svg viewBox="0 0 720 300" width="100%" role="img" aria-label="How an agent run works" style={{ display: "block" }}>
      <Defs m={m} />
      <Node x={10} y={20} w={150} h={58} title="Task prompt" sub="instruction + context + 9 functions" tone="muted" />
      <Node x={250} y={20} w={170} h={58} title="Model" sub="replies with one action per round" tone="accent" />
      <Node x={540} y={20} w={170} h={58} title="FHIR test server" sub="real data, fixed clock" />
      <Node x={250} y={150} w={170} h={50} title="POST" sub="recorded, never executed" tone="warn" />
      <Node x={540} y={150} w={170} h={50} title="Grader" sub="expected answer from FHIR" />
      <Node x={250} y={238} w={170} h={50} title="FINISH([answer])" sub="ends the run" tone="ok" />
      <Node x={540} y={238} w={170} h={50} title="Verdict" sub="correct or incorrect" tone="ok" />
      <Arrow m={m} d="M160 49 H246" />
      <Arrow m={m} d="M420 40 H536" label="GET request" lx={478} ly={34} />
      <Arrow m={m} d="M536 62 H424" label="JSON response" lx={478} ly={76} />
      <Arrow m={m} d="M300 78 V146" />
      <Note x={292} y={118} anchor="end">order</Note>
      <Arrow m={m} d="M372 146 V82" />
      <Note x={380} y={118}>“accepted”</Note>
      <Arrow m={m} d="M226 49 C190 140 190 220 246 260" label="answer" lx={190} ly={170} />
      <Arrow m={m} d="M420 175 H536" label="orders from history" lx={478} ly={168} dashed />
      <Arrow m={m} d="M420 263 H536" label="answer" lx={478} ly={256} />
      <Arrow m={m} d="M625 200 V234" />
      <Note x={10} y={130}>Up to 8 rounds.</Note>
      <Note x={10} y={145}>Any other reply ends</Note>
      <Note x={10} y={160}>the run as invalid.</Note>
    </svg>
  );
}

/** The study at a glance: tasks → runs → grading → review → results. */
export function StudyPipelineDiagram() {
  const m = "arw-pipe";
  const y = 30, h = 74, w = 124, gap = 22;
  const xs = [10, 10 + (w + gap), 10 + 2 * (w + gap), 10 + 3 * (w + gap), 10 + 4 * (w + gap)];
  return (
    <svg viewBox="0 0 720 140" width="100%" role="img" aria-label="The study pipeline" style={{ display: "block" }}>
      <Defs m={m} />
      <Node x={xs[0]} y={y} w={w} h={h} title="391 tasks" sub="300 original + 91 UCLA" tone="muted" />
      <Node x={xs[1]} y={y} w={w} h={h} title="Agent runs" sub="each model × 3 runs" tone="accent" />
      <Node x={xs[2]} y={y} w={w} h={h} title="Automatic grade" sub="Stanford + UCLA graders" />
      <Node x={xs[3]} y={y} w={w} h={h} title="Team review" sub="blind grades · harm" tone="warn" />
      <Node x={xs[4]} y={y} w={w} h={h} title="Results" sub="metrics · figures · deck" tone="ok" />
      {xs.slice(0, 4).map((x, i) => (
        <Arrow key={i} m={m} d={`M${x + w} ${y + h / 2} H${x + w + gap - 3}`} />
      ))}
      <Note x={10} y={128}>In the app: Tasks → Trajectories and Patient Lists → Overview → Grade, Harm Review, Agreement.</Note>
    </svg>
  );
}

/** Proportional bar of the 391 tasks by split. */
export function TaskSplitsDiagram() {
  const parts: [string, number, string][] = [
    ["Original 300", 300, "var(--split-original)"],
    ["Step 1 · new patients", 30, "var(--split-new_patient)"],
    ["Step 2 · reworded", 30, "var(--split-reworded)"],
    ["Step 3 · novel", 31, "var(--split-novel)"],
  ];
  const total = parts.reduce((a, [, n]) => a + n, 0);
  const W = 700;
  const segs = parts.map(([label, n, color], i) => {
    const x0 = 10 + (parts.slice(0, i).reduce((a, [, k]) => a + k, 0) / total) * W;
    return { label, n, color, x0, w: (n / total) * W, i };
  });
  return (
    <svg viewBox="0 0 720 120" width="100%" role="img" aria-label="Tasks by split: 300 original, 30 Step 1, 30 Step 2, 31 Step 3" style={{ display: "block" }}>
      {segs.map((sg) => (
        <rect key={sg.label} x={sg.x0 + (sg.i ? 1 : 0)} y={20} width={Math.max(2, sg.w - (sg.i ? 1 : 0))} height={26} rx={sg.i === 0 ? 5 : 2} fill={sg.color} />
      ))}
      <text x={20} y={38} fontSize={12} fontWeight={600} fill="#fff">
        300 original Stanford tasks (10 types × 30)
      </text>
      {segs.slice(1).map((sg, i) => (
        <g key={sg.label}>
          <rect x={10 + i * 235} y={70} width={10} height={10} rx={2} fill={sg.color} />
          <text x={26 + i * 235} y={79} fontSize={11.5} fill="var(--fg)">
            {sg.label}: {sg.n}
          </text>
        </g>
      ))}
      <Note x={10} y={104}>The 91 UCLA tasks are the three small segments on the right. Each has 30–31 tasks, so its confidence interval is wide.</Note>
    </svg>
  );
}

/** First sign-in and later sign-ins. */
export function SignInDiagram() {
  const m = "arw-sign";
  const y1 = 22, y2 = 112, h = 52, w = 150, g = 26;
  const first = ["Setup link", "Set a password", "Scan the QR code", "Enter the code"];
  const subs1 = ["from the admin", "of your choosing", "with an authenticator app", "6 digits, from the app"];
  const later = ["Email + password", "6-digit code", "Signed in"];
  const subs2 = ["on the sign-in page", "from the authenticator app", "until you sign out"];
  return (
    <svg viewBox="0 0 720 180" width="100%" role="img" aria-label="Sign-in flow" style={{ display: "block" }}>
      <Defs m={m} />
      <text x={10} y={14} fontSize={11} fontWeight={600} fill="var(--muted)">
        First time
      </text>
      {first.map((t, i) => (
        <g key={t}>
          <Node x={10 + i * (w + g)} y={y1} w={w} h={h} title={t} sub={subs1[i]} tone={i === 0 ? "muted" : "panel"} />
          {i < first.length - 1 && <Arrow m={m} d={`M${10 + i * (w + g) + w} ${y1 + h / 2} H${10 + (i + 1) * (w + g) - 3}`} />}
        </g>
      ))}
      <text x={10} y={104} fontSize={11} fontWeight={600} fill="var(--muted)">
        Every time after
      </text>
      {later.map((t, i) => (
        <g key={t}>
          <Node x={10 + i * (w + g)} y={y2} w={w} h={h} title={t} sub={subs2[i]} tone={i === 2 ? "ok" : "panel"} />
          {i < later.length - 1 && <Arrow m={m} d={`M${10 + i * (w + g) + w} ${y2 + h / 2} H${10 + (i + 1) * (w + g) - 3}`} />}
        </g>
      ))}
    </svg>
  );
}

/** How review data flows into the metrics. */
export function ReviewFlowDiagram() {
  const m = "arw-review";
  return (
    <svg viewBox="0 0 720 210" width="100%" role="img" aria-label="Review workflow" style={{ display: "block" }}>
      <Defs m={m} />
      <Node x={10} y={80} w={130} h={50} title="Model runs" sub="3 runs per task" tone="accent" />
      <Node x={200} y={20} w={170} h={50} title="Automatic grader" sub="correct / incorrect" />
      <Node x={200} y={140} w={170} h={50} title="Blind A/B grading" sub="Grade page" tone="warn" />
      <Node x={430} y={20} w={130} h={50} title="Harm review" sub="failed runs only" tone="warn" />
      <Node x={430} y={140} w={130} h={50} title="Agreement" sub="manual vs auto, κ" />
      <Node x={600} y={80} w={110} h={50} title="Metrics" sub="make dump-grades" tone="ok" />
      <Arrow m={m} d="M140 95 L196 50" />
      <Arrow m={m} d="M140 115 L196 160" />
      <Arrow m={m} d="M370 45 H426" label="failures" lx={398} ly={38} />
      <Arrow m={m} d="M370 165 H426" />
      <Arrow m={m} d="M285 70 V136" dashed />
      <Note x={292} y={108}>compared</Note>
      <Arrow m={m} d="M560 45 L596 95" />
      <Arrow m={m} d="M560 165 L596 115" />
    </svg>
  );
}
