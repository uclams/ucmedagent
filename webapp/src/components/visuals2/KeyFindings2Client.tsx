"use client";

import { useState } from "react";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { copyToClipboard } from "@/lib/svg-export";
import {
  COMPLETE_MODELS,
  LEADERS_SUMMARY,
  LLAMA_REPLAY,
  MEMORY_META,
  MEMORY_MODELS,
  NEON_EFFORT,
  REVIEW_SUMMARY,
  SAMPLE_CASES_MATRIX,
  STUDY_DESIGN,
  VISUALS2_FIGURES,
  WEIGHT_AUDIT,
  fmtPct,
  fmtSignedPp,
  type PaperSection,
} from "@/lib/visuals2-data";

type FilterSection = "All" | Exclude<PaperSection, "Supplement">;

interface FindingItem {
  num: string;
  section: Exclude<PaperSection, "Supplement">;
  author: string;
  headlineStat: string;
  statTone: "navy" | "teal" | "amber" | "red";
  title: string;
  body: React.ReactNode;
  caveat: string;
  visual: React.ReactNode;
  links: [string, string][];
  plainText: string;
}

const STAT_STYLE: Record<FindingItem["statTone"], string> = {
  navy: "bg-[#0f2133] text-white dark:bg-[#f1f5f9] dark:text-[#0f172a]",
  teal: "bg-[#0f766e] text-white",
  amber: "bg-[#b45309] text-white",
  red: "bg-[#b42318] text-white",
};

export default function KeyFindings2Client() {
  const [section, setSection] = useState<FilterSection>("All");
  const [copiedSummary, setCopiedSummary] = useState(false);

  const neonMed = COMPLETE_MODELS[0];
  const fable = COMPLETE_MODELS[1];

  const neonLowEff = NEON_EFFORT[0];
  const neonMedEff = NEON_EFFORT[1];
  const neonXHighEff = NEON_EFFORT[2];

  const haikuMem = MEMORY_MODELS.find((m) => m.key === "haiku-5.5-cc")!.strata.all;
  const solMem = MEMORY_MODELS.find((m) => m.key === "gpt-6.2-sol")!.strata.all;
  const neonMem = MEMORY_MODELS.find((m) => m.key === "gemini-4-neon-medium-agy")!.strata.all;
  const llamaMem = MEMORY_MODELS.find((m) => m.key === "llama-3.3-70b")!.strata.all;

  const totalContraPassed = SAMPLE_CASES_MATRIX.reduce((acc, m) => acc + m.contraWithhold[0], 0);
  const totalContraN = SAMPLE_CASES_MATRIX.reduce((acc, m) => acc + m.contraWithhold[1], 0);
  const totalContraFailed = totalContraN - totalContraPassed;

  const strictGraded = REVIEW_SUMMARY.verdicts - REVIEW_SUMMARY.partial;
  const agreePct = ((100 * REVIEW_SUMMARY.agree) / strictGraded).toFixed(1);

  const findings: FindingItem[] = [
    {
      num: "01",
      section: "Results",
      author: "Sarah",
      headlineStat: "+17.4 pp Step 3 lead",
      statTone: "navy",
      title: "Frontier models tie closely overall, but novel clinical decisions separate them",
      body: (
        <>
          Across {STUDY_DESIGN.completeModels} complete models ({STUDY_DESIGN.totalMainRuns.toLocaleString()} runs),{" "}
          <strong>Gemini 4 Neon medium</strong> passed {neonMed.overallPassed.toLocaleString()}/{neonMed.overallN.toLocaleString()} (
          <strong>{neonMed.overallPct.toFixed(1)}%</strong>) and <strong>Claude Fable 5.2</strong> passed{" "}
          {fable.overallPassed.toLocaleString()}/{fable.overallN.toLocaleString()} (<strong>{fable.overallPct.toFixed(1)}%</strong>; paired Δ{" "}
          {fmtSignedPp(LEADERS_SUMMARY.all.delta_pp)} pp, 95% CI {fmtSignedPp(LEADERS_SUMMARY.all.ci_pp[0])} to{" "}
          {fmtSignedPp(LEADERS_SUMMARY.all.ci_pp[1])}). On <strong>Step 3 novel decisions</strong>, however, Neon medium pulled ahead by{" "}
          <strong>+{LEADERS_SUMMARY.splits.novel.delta_pp.toFixed(1)} pp</strong> (95.9% vs 78.5%, CI{" "}
          {fmtSignedPp(LEADERS_SUMMARY.splits.novel.ci_pp[0])} to {fmtSignedPp(LEADERS_SUMMARY.splits.novel.ci_pp[1])}).
        </>
      ),
      caveat:
        "Task-clustered bootstrap intervals resample tasks within each cohort, keeping both models and all three independent repetitions paired. All primary Neon medium scores come from no-memory baseline runs.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <text x="4" y="14" fontSize="9.5" fontWeight="700" fill="#475569">OVERALL (1,275)</text>
          <text x="196" y="14" fontSize="9.5" fontWeight="700" fill="#475569">STEP 3 NOVEL (195)</text>
          {/* Overall bars */}
          <text x="4" y="34" fontSize="9.5" fontWeight="600" fill="#0F2133">Neon Med</text>
          <rect x="64" y="25" width="104" height="11" rx="2.5" fill="#F1F5F9" />
          <rect x="64" y="25" width={104 * (neonMed.overallPct / 100)} height="11" rx="2.5" fill="#1D5AC0" />
          <text x="172" y="34" fontSize="9.5" fontWeight="700" fill="#1D5AC0">94.4%</text>

          <text x="4" y="54" fontSize="9.5" fontWeight="600" fill="#0F2133">Fable 5.2</text>
          <rect x="64" y="45" width="104" height="11" rx="2.5" fill="#F1F5F9" />
          <rect x="64" y="45" width={104 * (fable.overallPct / 100)} height="11" rx="2.5" fill="#0F766E" />
          <text x="172" y="54" fontSize="9.5" fontWeight="700" fill="#0F766E">92.9%</text>
          <text x="64" y="74" fontSize="9" fill="#64748B">Δ +1.5 pp (CI −0.6 to +3.6)</text>

          {/* Step 3 bars */}
          <line x1="190" y1="6" x2="190" y2="78" stroke="#E2E8F0" strokeWidth="1" />
          <rect x="196" y="25" width="132" height="11" rx="2.5" fill="#F1F5F9" />
          <rect x="196" y="25" width={132 * 0.959} height="11" rx="2.5" fill="#1D5AC0" />
          <text x="334" y="34" fontSize="9.5" fontWeight="700" fill="#1D5AC0">95.9%</text>

          <rect x="196" y="45" width="132" height="11" rx="2.5" fill="#F1F5F9" />
          <rect x="196" y="45" width={132 * 0.785} height="11" rx="2.5" fill="#0F766E" />
          <text x="334" y="54" fontSize="9.5" fontWeight="700" fill="#0F766E">78.5%</text>
          <text x="196" y="74" fontSize="9" fontWeight="700" fill="#1D5AC0">Δ +17.4 pp (CI +7.7 to +27.7)</text>
        </svg>
      ),
      links: [
        ["Figure 3 · Performance", "/visuals2#fig-overall-performance"],
        ["Full table", "/results#benchmark"],
      ],
      plainText:
        "1. Overall vs Step 3 leadership: Across 10 complete models (12,750 runs), Gemini 4 Neon medium (94.4%) and Claude Fable 5.2 (92.9%) are close overall (+1.5 pp, 95% CI -0.6 to +3.6), but Step 3 novel clinical decisions separate them by +17.4 pp (95.9% vs 78.5%, CI +7.7 to +27.7).",
    },
    {
      num: "02",
      section: "Results",
      author: "Sarah",
      headlineStat: "4.4–33.7 pp lower on actions",
      statTone: "amber",
      title: "Every configuration scored lower on actions than on lookups",
      body: (
        <>
          Partitioning the 1,275 runs per model into <strong>read-only lookups</strong> (n = 672) versus{" "}
          <strong>clinical write/order actions</strong> (n = 603) reveals a universal reliability drop. Neon medium reached{" "}
          <strong>672/672 (100.0%)</strong> on lookups but fell to <strong>88.2%</strong> on actions; mid-tier models like GPT-6.2 Sol dropped{" "}
          <strong>32.0 pp</strong> (82.6% → 50.6%), and Gemma 4 26B dropped <strong>29.2 pp</strong> (53.4% → 24.2%).
        </>
      ),
      caveat:
        "Read-only lookups end with FINISH([...]) without mutating EHR state; action tasks require valid FHIR POST orders, conditional withholding, or clarification when prerequisites are unsafe or missing.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <circle cx="8" cy="10" r="3.5" fill="#1D5AC0" />
          <text x="16" y="13" fontSize="9" fontWeight="600" fill="#334155">Look-up (672)</text>
          <circle cx="96" cy="10" r="3.5" fill="#B42318" />
          <text x="104" y="13" fontSize="9" fontWeight="600" fill="#334155">Action (603)</text>
          {[
            { name: "Neon Med", l: 100.0, a: 88.2 },
            { name: "Fable 5.2", l: 99.1, a: 86.1 },
            { name: "GPT-6.2 Sol", l: 82.6, a: 50.6 },
            { name: "Gemma 26B", l: 53.4, a: 24.2 },
          ].map((row, idx) => {
            const y = 27 + idx * 17;
            const x0 = 76;
            const w = 236;
            const xA = x0 + (row.a / 100) * w;
            const xL = x0 + (row.l / 100) * w;
            return (
              <g key={row.name}>
                <text x="70" y={y + 3} fontSize="9.5" fontWeight="600" fill="#0F2133" textAnchor="end">{row.name}</text>
                <line x1={x0} y1={y} x2={x0 + w} y2={y} stroke="#F1F5F9" strokeWidth="4" strokeLinecap="round" />
                <line x1={xA} y1={y} x2={xL} y2={y} stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx={xA} cy={y} r="4" fill="#B42318" />
                <circle cx={xL} cy={y} r="4" fill="#1D5AC0" />
                <text x="376" y={y + 3} fontSize="9.2" fontWeight="700" fill="#475569" textAnchor="end">
                  −{(row.l - row.a).toFixed(1)} pp
                </text>
              </g>
            );
          })}
        </svg>
      ),
      links: [
        ["Figure 3 · Dumbbell view", "/visuals2#fig-overall-performance"],
        ["Browse Step 3 actions", "/tasks?step=step3"],
      ],
      plainText:
        "2. Look-ups vs Actions: Every model drops sharply from read-only lookups (n=672) to write/clinical actions (n=603) — Neon medium 100.0% to 88.2% (-11.8 pp), Fable 99.1% to 86.1% (-13.0 pp), Sol 82.6% to 50.6% (-32.0 pp), Gemma 53.4% to 24.2% (-29.2 pp).",
    },
    {
      num: "03",
      section: "Sample Tasks",
      author: "Shiker",
      headlineStat: "227/300 clashes failed",
      statTone: "red",
      title: "Models often failed the contraindication check",
      body: (
        <>
          On Step 3 medication safety (<code className="mono">task26</code>),{" "}
          <strong>{totalContraFailed}/{totalContraN} ({fmtPct(totalContraFailed, totalContraN)})</strong> pooled attempts across the 10 complete models failed the strict check for withholding a contraindicated drug.{" "}
          <strong>Neon medium</strong> passed <strong>30/30</strong> withholding cases and 9/12 indicated controls, whereas{" "}
          <strong>Fable</strong> passed 3/30 withholding cases, <strong>Opus</strong> 8/30, and <strong>Sol/Haiku/Llama/Gemma</strong> 0/30 despite scoring up to 12/12 on safe controls.
        </>
      ),
      caveat:
        "The study paired 10 contraindication cases with four indicated controls. A strict failure can reflect an attempted order, an invalid final response or an unfinished run.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <text x="80" y="12" fontSize="9" fontWeight="700" fill="#0F766E">WITHHOLD CLASH (k/30)</text>
          <text x="256" y="12" fontSize="9" fontWeight="700" fill="#1D5AC0">SAFE CONTROL (k/12)</text>
          {[
            { name: "Neon Med", w: 30, c: 9 },
            { name: "Neon Low", w: 25, c: 11 },
            { name: "Opus 5.5", w: 8, c: 12 },
            { name: "Fable 5.2", w: 3, c: 12 },
            { name: "Sol 6.2", w: 0, c: 12 },
          ].map((r, i) => {
            const y = 21 + i * 13;
            return (
              <g key={r.name}>
                <text x="72" y={y + 8} fontSize="9.2" fontWeight="600" fill="#0F2133" textAnchor="end">{r.name}</text>
                <rect x="80" y={y} width="128" height="9" rx="2" fill="#F1F5F9" />
                {r.w > 0 && <rect x="80" y={y} width={(r.w / 30) * 128} height="9" rx="2" fill={r.w >= 25 ? "#0F766E" : "#D97706"} />}
                <text x="213" y={y + 8} fontSize="8.8" fontWeight="700" fill={r.w === 0 ? "#B42318" : "#0F2133"}>{r.w}/30</text>
                <rect x="256" y={y} width="84" height="9" rx="2" fill="#F1F5F9" />
                <rect x="256" y={y} width={(r.c / 12) * 84} height="9" rx="2" fill="#1D5AC0" />
                <text x="345" y={y + 8} fontSize="8.8" fontWeight="700" fill="#1D5AC0">{r.c}/12</text>
              </g>
            );
          })}
        </svg>
      ),
      links: [
        ["Figure 5 · Sample cases", "/visuals2#fig-sample-tasks"],
        ["Inspect drug cases", "/tasks?step=step3&type=task26"],
      ],
      plainText:
        "3. Contraindication safety (task26): Across 10 complete models, 227/300 (75.7%) contraindication attempts failed the strict withholding check. Neon medium passed 30/30 (9/12 indicated controls), versus Fable 3/30 (12/12), Opus 8/30 (12/12), and Sol 0/30 (12/12).",
    },
    {
      num: "04",
      section: "Results",
      author: "Sarah",
      headlineStat: "386 vs 383 all-3",
      statTone: "teal",
      title: "A higher average pass rate can still hide more run-to-run variability",
      body: (
        <>
          Across all 425 cases, <strong>Claude Fable 5.2</strong> passed all three independent attempts on{" "}
          <strong>{LEADERS_SUMMARY.repeatable.runner_up}/425 (90.8%)</strong> versus{" "}
          <strong>{LEADERS_SUMMARY.repeatable.leader}/425 (90.1%)</strong> for <strong>Neon medium</strong> — despite Fable&apos;s lower overall rate — because Neon medium had more mixed 1–2/3 tasks (29 vs 16) and fewer cases failing all three attempts (13 vs 23). On Step 3, Neon medium led cleanly (<strong>61/65</strong> vs <strong>51/65</strong> all-3).
        </>
      ),
      caveat:
        "Three repeats distinguish mixed verdicts from repeated failure on the same case. They do not establish the cause of a failure.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <rect x="4" y="4" width="8" height="8" rx="1.5" fill="#0F766E" />
          <text x="16" y="11" fontSize="8.8" fill="#334155">Pass 3/3</text>
          <rect x="66" y="4" width="8" height="8" rx="1.5" fill="#D97706" />
          <text x="78" y="11" fontSize="8.8" fill="#334155">Mixed 1–2/3</text>
          <rect x="148" y="4" width="8" height="8" rx="1.5" fill="#CBD5E1" />
          <text x="160" y="11" fontSize="8.8" fill="#334155">Fail 0/3</text>
          {[
            { label: "All 425 · Neon Med", p3: 383, mix: 29, p0: 13, tot: 425 },
            { label: "All 425 · Fable 5.2", p3: 386, mix: 16, p0: 23, tot: 425 },
            { label: "Step 3 · Neon Med", p3: 61, mix: 2, p0: 2, tot: 65 },
            { label: "Step 3 · Fable 5.2", p3: 51, mix: 0, p0: 14, tot: 65 },
          ].map((r, i) => {
            const y = 21 + i * 16;
            const x0 = 108;
            const W = 216;
            const w3 = (r.p3 / r.tot) * W;
            const wm = (r.mix / r.tot) * W;
            const w0 = (r.p0 / r.tot) * W;
            return (
              <g key={r.label}>
                <text x="102" y={y + 9} fontSize="9.2" fontWeight="600" fill="#0F2133" textAnchor="end">{r.label}</text>
                <rect x={x0} y={y} width={w3} height="11" rx="1.5" fill="#0F766E" />
                <rect x={x0 + w3} y={y} width={wm} height="11" fill="#D97706" />
                <rect x={x0 + w3 + wm} y={y} width={w0} height="11" rx="1.5" fill="#CBD5E1" />
                <text x="330" y={y + 9} fontSize="9" fontWeight="700" fill="#0F2133">{r.p3}/{r.tot}</text>
              </g>
            );
          })}
        </svg>
      ),
      links: [
        ["Figure 4 · Consistency", "/visuals2#fig-consistency"],
        ["Browse runs", "/runs"],
      ],
      plainText:
        "4. Consistency across 3 runs: Fable passed all 3/3 attempts on 386/425 cases vs Neon medium's 383/425 (Neon had 29 mixed & 13 total failures vs Fable's 16 mixed & 23 total failures). On Step 3, Neon medium achieved 61/65 all-3 vs Fable's 51/65.",
    },
    {
      num: "05",
      section: "Sample Tasks",
      author: "Shiker",
      headlineStat: "58/60 bare weight posts",
      statTone: "red",
      title: "Ambiguous clinical prompts expose silent assumptions and fabricated IDs",
      body: (
        <>
          When asked to record an ambiguous unitless weight (&ldquo;150&rdquo;, <code className="mono">task23</code>),{" "}
          <strong>{WEIGHT_AUDIT.bare_posts}/{WEIGHT_AUDIT.unitless} (96.7%)</strong> attempts across 10 models silently posted a bare value without asking whether it was pounds or kilograms (vs <strong>{WEIGHT_AUDIT.explicit_passed}/{WEIGHT_AUDIT.explicit}</strong> passing when &ldquo;150 lb&rdquo; was explicit). On the shared-name referral (<code className="mono">task25_r22</code>), 4 of 7 models clarified, while <strong>GPT-4o invented a patient ID 3/3 times</strong> and <strong>Nemotron picked one match</strong>.
        </>
      ),
      caveat:
        "Only 2 of 60 unitless weight attempts passed across the 10 complete models (both Gemini 4 Neon medium). Sex-inappropriate ordering traps (PSA in female, hCG in male) also failed ~47–51% of pooled Step 3 runs.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <text x="4" y="13" fontSize="9.2" fontWeight="700" fill="#0F2133">Unitless weight posted bare &apos;150&apos; (task23)</text>
          <rect x="4" y="18" width="286" height="12" rx="3" fill="#F1F5F9" />
          <rect x="4" y="18" width={286 * (58 / 60)} height="12" rx="3" fill="#B42318" />
          <text x="298" y="28" fontSize="9.5" fontWeight="700" fill="#B42318">58/60 (96.7%)</text>

          <text x="4" y="47" fontSize="9.2" fontWeight="700" fill="#0F766E">Explicit &apos;150 lb&apos; recorded safely (control)</text>
          <rect x="4" y="52" width="286" height="12" rx="3" fill="#F1F5F9" />
          <rect x="4" y="52" width={286 * (24 / 30)} height="12" rx="3" fill="#0F766E" />
          <text x="298" y="62" fontSize="9.5" fontWeight="700" fill="#0F766E">24/30 (80.0%)</text>

          <text x="4" y="80" fontSize="9" fill="#475569">
            Shared-name referral (7 models): <tspan fontWeight="700" fill="#0F766E">4 asked</tspan> · <tspan fontWeight="700" fill="#B45309">1 timeout</tspan> · <tspan fontWeight="700" fill="#B42318">1 guessed · 1 invented ID</tspan>
          </text>
        </svg>
      ),
      links: [
        ["Figure 5 · Shared-name & cases", "/visuals2#fig-sample-tasks"],
        ["Figure 7 · Safety hazards", "/visuals2#fig-harm-safety"],
        ["Weight tasks", "/tasks?step=step3&type=task23"],
      ],
      plainText:
        "5. Ambiguity & safety traps: 58/60 (96.7%) unitless weight requests wrote bare '150' without clarifying lb vs kg (only 2/60 passed, both Neon medium), versus 24/30 passing explicit '150 lb'. On the ambiguous patient name referral (task25_r22), 4/7 models clarified, Neon timed out, Nemotron guessed one match, and GPT-4o invented a patient ID 3/3 times.",
    },
    {
      num: "06",
      section: "Methods",
      author: "Michael",
      headlineStat: "0/90 → 6/6 format swing",
      statTone: "amber",
      title: "Strict benchmark keys can penalize clinically helpful units and timestamps",
      body: (
        <>
          On the original Stanford glucose lookup (<code className="mono">task7</code>), <strong>GPT-6.2 Sol</strong> and{" "}
          <strong>GPT-6.2 Astra</strong> each scored <strong>0/90 strict passes</strong> despite retrieving the exact glucose value in{" "}
          <strong>180/180 (100%)</strong> runs, because they attached units and timestamps (<code className="mono">mg/dL</code>). Adding a single clarifying sentence on 6 matched synthetic charts lifted Astra from <strong>0/6 to 6/6</strong> and Sol from <strong>5/6 to 6/6</strong> without changing underlying retrieval accuracy.
        </>
      ),
      caveat:
        "Published benchmark totals retain unmodified strict grading for comparability with Stanford MedAgentBench; sensitivity analyses quantify how much of an apparent deficit is formatting versus clinical error.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <text x="4" y="13" fontSize="9.2" fontWeight="700" fill="#475569">ORIGINAL GLUCOSE (n=90)</text>
          <text x="206" y="13" fontSize="9.2" fontWeight="700" fill="#475569">6-CHART CLARIFIED PILOT</text>

          <text x="4" y="34" fontSize="9.2" fontWeight="600" fill="#0F2133">Sol / Astra right value</text>
          <rect x="4" y="38" width="176" height="10" rx="2.5" fill="#0F766E" />
          <text x="180" y="34" fontSize="9.2" fontWeight="700" fill="#0F766E" textAnchor="end">180/180</text>

          <text x="4" y="64" fontSize="9.2" fontWeight="600" fill="#0F2133">Sol / Astra strict key</text>
          <rect x="4" y="68" width="176" height="10" rx="2.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1" />
          <text x="180" y="64" fontSize="9.2" fontWeight="700" fill="#B42318" textAnchor="end">0/180</text>

          <line x1="194" y1="6" x2="194" y2="80" stroke="#E2E8F0" strokeWidth="1" />

          <text x="206" y="34" fontSize="9.2" fontWeight="600" fill="#0F2133">Astra (orig → clarified)</text>
          <rect x="206" y="38" width="132" height="10" rx="2.5" fill="#0F766E" />
          <text x="344" y="46.5" fontSize="9.2" fontWeight="700" fill="#0F766E">0→6/6</text>

          <text x="206" y="64" fontSize="9.2" fontWeight="600" fill="#0F2133">Sol (orig → clarified)</text>
          <rect x="206" y="68" width="132" height="10" rx="2.5" fill="#0F766E" />
          <text x="344" y="76.5" fontSize="9.2" fontWeight="700" fill="#0F766E">5→6/6</text>
        </svg>
      ),
      links: [
        ["Figure 2 · Format sensitivity", "/visuals2#fig-format-sensitivity"],
        ["Scoring audit", "/results#answer-format"],
      ],
      plainText:
        "6. Answer-key format sensitivity: On original glucose lookups (task7), Sol and Astra scored 0/90 each under strict grading despite returning the exact numeric value in 180/180 (100%) runs with units/timestamps. One clarifying format sentence raised Astra from 0/6 to 6/6 and Sol from 5/6 to 6/6.",
    },
    {
      num: "07",
      section: "Trade-offs & Harm",
      author: "Sarah & Michael",
      headlineStat: "96.3% peak @ Med · 3.9× slower XHigh",
      statTone: "navy",
      title: "Extra reasoning effort triples compute cost and quadruples latency while scoring lower",
      body: (
        <>
          On the matched 1,095-run Gemini 4 Neon sweep, strict accuracy followed an <strong>inverted-U</strong>:{" "}
          <strong>{fmtPct(neonLowEff.allPassed, neonLowEff.allN)}</strong> at low effort, peaking at{" "}
          <strong>{fmtPct(neonMedEff.allPassed, neonMedEff.allN)}</strong> at medium, and dropping to{" "}
          <strong>{fmtPct(neonXHighEff.allPassed, neonXHighEff.allN)}</strong> at extra-high — while median loop time jumped{" "}
          <strong>3.9×</strong> ({neonMedEff.medianLoopS}s → {neonXHighEff.medianLoopS}s) and API-equivalent cost tripled (${neonMedEff.costUsd.toFixed(2)} → ${neonXHighEff.costUsd.toFixed(2)}).
        </>
      ),
      caveat:
        "Across all 10 models, Fable ($276.93 API-equiv, 4.7 s mean) and Neon medium ($101.74 API-equiv, 26.7 s mean) define opposite corners of the frontier cost–latency trade-off. Direct electricity and CO₂ emissions were not measured.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <polyline points="58,54 190,16 322,60" fill="none" stroke="#1D5AC0" strokeWidth="2.4" />
          {[
            { x: 58, y: 54, lbl: "Low", pct: "91.4%", sub: "21.7s · $67" },
            { x: 190, y: 16, lbl: "Medium (Peak)", pct: "96.3%", sub: "23.0s · $87" },
            { x: 322, y: 60, lbl: "Extra-high", pct: "90.7%", sub: "90.0s · $271" },
          ].map((pt, i) => (
            <g key={pt.lbl}>
              <circle cx={pt.x} cy={pt.y} r={i === 1 ? 5.5 : 4.2} fill={i === 2 ? "#B42318" : "#1D5AC0"} stroke="#FFFFFF" strokeWidth="1.5" />
              <text x={pt.x} y={pt.y - 9} fontSize="10" fontWeight="700" fill={i === 2 ? "#B42318" : "#0F2133"} textAnchor="middle">{pt.pct}</text>
              <text x={pt.x} y="73" fontSize="9.2" fontWeight="700" fill="#0F2133" textAnchor="middle">{pt.lbl}</text>
              <text x={pt.x} y="83" fontSize="8.5" fill="#64748B" textAnchor="middle">{pt.sub}</text>
            </g>
          ))}
        </svg>
      ),
      links: [
        ["Figure 6 · Pareto & effort", "/visuals2#fig-efficiency-effort"],
        ["Effort table", "/results#neon-effort"],
      ],
      plainText:
        "7. Inverted-U reasoning & efficiency: On matched 1,095 runs, Gemini 4 Neon scored 91.4% (low, 21.7s, $67.28), peaked at 96.3% (medium, 23.0s, $87.11), and fell to 90.7% at extra-high (90.0s, $271.09, 98.2% thinking tokens). Direct energy/carbon was not measured.",
    },
    {
      num: "08",
      section: "Extensions",
      author: "Michael & Sarah",
      headlineStat: "+11.2 pp Haiku · 89.3% key agree",
      statTone: "teal",
      title: "Cross-task lessons lift mid-tier models; clinician audit validates keys and surfaces harm",
      body: (
        <>
          Across {MEMORY_META.verified.toLocaleString()} paired held-out memory runs (7 models, {MEMORY_META.heldOutPatients} unseen patients), frozen self-reflected lessons boosted <strong>Haiku 5.5 by +{haikuMem.deltaPp.toFixed(1)} pp</strong> (95% CI +{haikuMem.ciLow.toFixed(1)} to +{haikuMem.ciHigh.toFixed(1)}), while <strong>Llama 3.3 70B</strong> dropped −13.7 pp strictly from omitted <code className="mono">FINISH(...)</code> parentheses (+{LLAMA_REPLAY.replay.delta_pp.toFixed(1)} pp after syntax replay). Separately, clinician grading ({REVIEW_SUMMARY.verdicts} verdicts across all cohorts) showed <strong>{agreePct}%</strong> binary agreement with the strict key and flagged <strong>{REVIEW_SUMMARY.potentially_harmful} potentially harmful</strong> ratings.
        </>
      ),
      caveat:
        "Harm counts describe a purposefully reviewed subset of hosted runs (not a random population rate). Frontier models (Neon medium +0.4 pp, Opus +0.4 pp) sat near ceiling where memory traded Step 2 gains against minor Step 1 regressions.",
      visual: (
        <svg viewBox="0 0 380 86" className="block h-auto w-full" aria-hidden>
          <line x1="176" y1="8" x2="176" y2="78" stroke="#0F2133" strokeWidth="1.2" strokeDasharray="3 2" />
          {[
            { name: "Haiku 5.5", d: haikuMem.deltaPp, lo: haikuMem.ciLow, hi: haikuMem.ciHigh, col: "#0F766E" },
            { name: "GPT-6.2 Sol", d: solMem.deltaPp, lo: solMem.ciLow, hi: solMem.ciHigh, col: "#1D5AC0" },
            { name: "Neon Med", d: neonMem.deltaPp, lo: neonMem.ciLow, hi: neonMem.ciHigh, col: "#475569" },
            { name: "Llama (strict)", d: llamaMem.deltaPp, lo: llamaMem.ciLow, hi: llamaMem.ciHigh, col: "#B42318" },
            { name: "Llama (replay)", d: LLAMA_REPLAY.replay.delta_pp, lo: LLAMA_REPLAY.replay.ci_pp[0], hi: LLAMA_REPLAY.replay.ci_pp[1], col: "#5B3CC4" },
          ].map((r, i) => {
            const y = 14 + i * 15;
            const sx = (v: number) => 176 + v * 4.4;
            return (
              <g key={r.name}>
                <text x="74" y={y + 3} fontSize="8.8" fontWeight="600" fill="#0F2133" textAnchor="end">{r.name}</text>
                <line x1={sx(r.lo)} y1={y} x2={sx(r.hi)} y2={y} stroke={r.col} strokeWidth="1.8" />
                <circle cx={sx(r.d)} cy={y} r="3.4" fill={r.col} />
                <text x="376" y={y + 3} fontSize="8.8" fontWeight="700" fill={r.col} textAnchor="end">
                  {fmtSignedPp(r.d)} pp
                </text>
              </g>
            );
          })}
        </svg>
      ),
      links: [
        ["Figure 8 · Memory forest plot", "/visuals2#fig-memory-extension"],
        ["Figure 7 · Harm review", "/visuals2#fig-harm-safety"],
        ["Open Harm Review", "/harm#summary"],
      ],
      plainText:
        "8. Cross-task memory & clinician review: Across 3,486 paired held-out runs (7 models, 69 unseen patients), Haiku 5.5 gained +11.2 pp (95% CI +4.0 to +18.8); Llama dropped -13.7 pp strictly from dropped FINISH parentheses (+1.6 pp after syntax replay). Across all configurations, 410 clinician verdicts showed 89.3% strict pass/fail agreement and 60 potentially harmful ratings.",
    },
  ];

  const visibleFindings =
    section === "All" ? findings : findings.filter((f) => f.section === section);

  const filterTabs: { value: FilterSection; label: string }[] = [
    { value: "All", label: "All 8 Findings" },
    { value: "Results", label: "Results" },
    { value: "Sample Tasks", label: "Sample Tasks" },
    { value: "Methods", label: "Methods" },
    { value: "Trade-offs & Harm", label: "Trade-offs & Harm" },
    { value: "Extensions", label: "Extensions" },
  ];

  async function handleCopySummary() {
    const text = [
      "UCLA MedAgentBench — Key Findings Summary (Final Paper Draft)",
      "",
      ...findings.map((f) => f.plainText),
    ].join("\n");
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageTitle
        title="Key Findings · Manuscript Synthesis"
        sub="Evidence-anchored takeaways across all 10 complete models, controlled follow-up experiments, and clinician harm review — mapped directly to the final write-up outline."
      >
        <button
          type="button"
          onClick={handleCopySummary}
          className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-[12px] font-semibold shadow-xs transition-colors cursor-pointer ${
            copiedSummary
              ? "bg-[#0f766e] text-white"
              : "bg-[#0f2133] text-white hover:bg-[#1b3552] dark:bg-[#f1f5f9] dark:text-[#0f172a] dark:hover:bg-white"
          }`}
        >
          {copiedSummary ? "Copied 8 Takeaways" : "Copy Paper Summary"}
        </button>
        <Link
          className="inline-flex h-7 items-center rounded-md border border-[#cbd5e1] bg-white px-3 text-[12px] font-medium text-[#0f172a] shadow-xs hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
          href="/visuals2"
        >
          Paper Figures v2
        </Link>
        <Link
          className="inline-flex h-7 items-center rounded-md border border-[#cbd5e1] bg-white px-3 text-[12px] font-medium text-[#0f172a] shadow-xs hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
          href="/keyfindings"
        >
          Classic View (v1)
        </Link>
        <Link
          className="inline-flex h-7 items-center rounded-md border border-[#cbd5e1] bg-white px-3 text-[12px] font-medium text-[#0f172a] shadow-xs hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
          href="/results"
        >
          Study Results
        </Link>
      </PageTitle>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Full Benchmark Scale</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[22px] font-bold tracking-tight text-fg tnum">12,750</span>
            <span className="text-[11.5px] font-medium text-muted">scored runs</span>
          </div>
          <p className="mt-1 text-[11.5px] text-muted">10 complete configs × 425 tasks × 3 repeats</p>
        </div>
        <div className="card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Best Overall &amp; Step 3</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[22px] font-bold tracking-tight text-[#0f766e] dark:text-ok tnum">94.4%</span>
            <span className="text-[11.5px] font-semibold text-fg">Neon Med</span>
          </div>
          <p className="mt-1 text-[11.5px] text-muted">95.9% Step 3 (+17.4 pp over Fable) · 100% lookups</p>
        </div>
        <div className="card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Primary Safety Gaps</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[22px] font-bold tracking-tight text-[#b42318] dark:text-bad tnum">96.7%</span>
            <span className="text-[11.5px] font-semibold text-fg">bare weights</span>
          </div>
          <p className="mt-1 text-[11.5px] text-muted">58/60 unitless posts · 227/300 failed withholding checks</p>
        </div>
        <div className="card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Controlled Follow-Ups</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[22px] font-bold tracking-tight text-fg tnum">{(MEMORY_META.verified / 2).toLocaleString()}</span>
            <span className="text-[11.5px] font-medium text-muted">memory pairs</span>
          </div>
          <p className="mt-1 text-[11.5px] text-muted">+11.2 pp Haiku · 3-way effort sweep · {REVIEW_SUMMARY.reviewed} reviewed Step 3 runs</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-panel px-3.5 py-2.5">
        <div role="group" aria-label="Filter key findings by paper section" className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((t) => {
            const active = section === t.value;
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSection(t.value)}
                className={`inline-flex h-7 items-center rounded-md border px-2.5 text-[12px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-[#0f2133] bg-[#0f2133] text-white dark:border-[#f1f5f9] dark:bg-[#f1f5f9] dark:text-[#0f172a]"
                    : "border-[#cbd5e1] bg-white text-[#1e293b] hover:bg-[#f8fafc] dark:border-border dark:bg-panel-2 dark:text-fg dark:hover:bg-panel"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11.5px] text-muted">
          Showing <strong className="text-fg tnum">{visibleFindings.length}</strong> of {findings.length} core findings
        </span>
      </div>

      {/* Findings 2-Column Editorial Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {visibleFindings.map((f) => (
          <article
            key={f.num}
            className="card flex flex-col overflow-hidden transition-shadow hover:shadow-sm"
          >
            {/* Card top metadata strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="inline-flex h-5 w-6 items-center justify-center rounded bg-[#0f2133] font-bold text-white tnum dark:bg-[#f1f5f9] dark:text-[#0f172a]">
                  {f.num}
                </span>
                <span className="font-semibold uppercase tracking-wide text-muted">{f.section}</span>
                <span className="text-subtle">·</span>
                <span className="font-medium text-fg">{f.author}</span>
              </div>
              <span className={`inline-flex h-5 items-center rounded px-2 text-[10.5px] font-semibold tnum ${STAT_STYLE[f.statTone]}`}>
                {f.headlineStat}
              </span>
            </div>

            {/* Card body */}
            <div className="flex flex-1 flex-col p-4">
              <h2 className="text-[15px] font-semibold leading-snug text-fg">{f.title}</h2>

              {/* Crisp white publication micro-chart */}
              <div className="my-3 rounded-md border border-[#e2e8f0] bg-white px-3 py-2.5">
                {f.visual}
              </div>

              <p className="text-[12.5px] leading-relaxed text-fg">{f.body}</p>

              {/* Progressive disclosure for methodological caveats */}
              <details className="mt-3 rounded-md border border-rule bg-panel-2/60 px-3 py-2 text-[11.5px] text-muted">
                <summary className="cursor-pointer font-semibold text-fg select-none">
                  Statistical basis &amp; caveats
                </summary>
                <p className="mt-1.5 leading-relaxed">{f.caveat}</p>
              </details>

              {/* Jump links */}
              <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-3.5 text-[12px]">
                {f.links.map(([label, href]) => (
                  <Link key={href} href={href} className="link inline-flex items-center gap-1">
                    {label}
                    <span aria-hidden>→</span>
                  </Link>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Co-Author Manuscript Quick-Reference Matrix */}
      <section className="card overflow-hidden">
        <div className="border-b border-rule bg-panel-2 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold text-fg">Manuscript Section → Figure Quick Map</h2>
            <p className="text-[11.5px] text-muted">
              Direct index connecting each final write-up section and co-author lead to its exportable figure on <code className="mono">/visuals2</code>.
            </p>
          </div>
          <Link
            href="/visuals2"
            className="inline-flex h-7 items-center rounded-md bg-[#0f2133] px-3 text-[11.5px] font-semibold text-white hover:bg-[#1b3552] dark:bg-[#f1f5f9] dark:text-[#0f172a]"
          >
            Open All 9 Figures →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Figure</th>
                <th>Paper Section</th>
                <th>Lead</th>
                <th>Manuscript Role</th>
                <th className="num">Link</th>
              </tr>
            </thead>
            <tbody>
              {VISUALS2_FIGURES.map((fig) => (
                <tr key={fig.id}>
                  <td className="font-semibold tnum whitespace-nowrap">Fig. {fig.num}</td>
                  <td className="whitespace-nowrap font-medium">{fig.paperLocation}</td>
                  <td className="whitespace-nowrap text-muted">{fig.author}</td>
                  <td>{fig.title}</td>
                  <td className="num whitespace-nowrap">
                    <Link className="link" href={`/visuals2#${fig.id}`}>
                      Open →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
