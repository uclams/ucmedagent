import data from "./data/deckData.json";
import { mountHeroCanvas } from "./threeHero.js";
import { mountPareto3D } from "./threePareto.js";
import {
  mountEhrLoopSvg,
  mountLeaderboardChart,
  mountSortableTable,
  mountSafetyExplorer,
  mountEffortExplorer,
  mountMemoryForest,
  mountAuditExplorer,
} from "./charts.js";

/**
 * 12 focused, zero-bloat keynote slides combining Three.js WebGL visuals,
 * animated interactive SVGs, accessible sortable tables, and verified numbers.
 */
export const SLIDES = [
  // 1. HERO (Three.js 3D Clinical Graph)
  {
    id: "hero",
    kicker: "UCLA Extension · Final v3",
    title: "Can AI agents do chart work?",
    speaker: "Dimitrios · Sarah · Michael · Shiker",
    notes: "Final v3 interactive presentation combining 10 complete configurations (12,750 baseline runs), all 1,095 matched Neon Extra-High runs, and all seven held-out lesson trials (3,486 held-out runs).",
    render(el, ctx) {
      el.className = "slide slide--hero";
      el.innerHTML = `
        <canvas class="hero-canvas" aria-hidden="true"></canvas>
        <div class="hero-overlay">
          <div>
            <div class="hero-eyebrow">BE M227 / IS M254 · DEC 1, 2026 · LIVE DATA DECK</div>
            <h1 class="hero-h1">${data.meta.title}</h1>
            <p class="hero-sub">${data.meta.subtitle}</p>
            <p class="hero-authors">${data.meta.authors}</p>
          </div>
          <div class="hero-metrics">
            <div class="hero-metric hero-metric--blue">
              <div class="kpi-num text-blue">425</div>
              <div class="kpi-label"><strong>Frozen EHR tasks</strong><br>300 Stanford + 125 UCLA</div>
            </div>
            <div class="hero-metric hero-metric--teal">
              <div class="kpi-num text-teal">12,750</div>
              <div class="kpi-label"><strong>Main baseline runs</strong><br>10 complete configurations × 3 reps</div>
            </div>
            <div class="hero-metric">
              <div class="kpi-num">3,486</div>
              <div class="kpi-label"><strong>Paired memory runs</strong><br>7 models on 83 held-out tasks</div>
            </div>
            <div class="hero-metric hero-metric--orange">
              <div class="kpi-num text-teal">94.4%</div>
              <div class="kpi-label"><strong>New #1 overall score</strong><br>Gemini 4 Neon medium</div>
            </div>
          </div>
        </div>
      `;
      return mountHeroCanvas(el.querySelector(".hero-canvas"), ctx);
    },
  },

  // 2. MOTIVATION & INTERACTIVE EHR AGENT LOOP SVG
  {
    id: "loop",
    kicker: "Motivation & Architecture",
    title: "AI is already inside the EHR — how do we test it?",
    speaker: "Dimitrios",
    notes: "Epic Art (Ask Art, Summaries, AI Charting) already reads and drafts chart actions. MedAgentBench (Jiang et al., NEJM AI 2025) evaluates agents in a live FHIR sandbox with 9 functions and 8 max rounds. Click any node to step through the loop.",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Motivation & Architecture</p>
          <h1 class="slide-title">AI is already inside the EHR — how do we test it?</h1>
          <p class="slide-subtitle">Ask Art, hospital-course summaries, and AI Charting already read and act on charts. Click any stage in the evaluation loop below.</p>
        </div>
        <div class="grid-asym">
          <div class="card" style="justify-content:center;gap:12px;">
            <div id="ehr-svg-host"></div>
            <div id="ehr-detail-box" class="card card--soft" style="padding:12px 14px;"></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div id="ehr-step-buttons" style="display:flex;flex-direction:column;gap:8px;"></div>
            <div class="card card--accent-orange" style="margin-top:auto;">
              <h3>Published benchmark context</h3>
              <p><b>MedAgentBench v1</b> (NEJM AI 2025): best original score <b>69.7%</b> (Claude 3.5 Sonnet v2; 85% look-ups vs 54% actions).<br><b>MedAgentBench v2</b> (PSB 2026): redesigned GPT-4.1 reached <b>91.0% → 98.0%</b> with memory; authors cite <b>&gt;95%</b> as clinical threshold.</p>
            </div>
          </div>
        </div>
      `;
      mountEhrLoopSvg(
        el.querySelector("#ehr-svg-host"),
        el.querySelector("#ehr-step-buttons"),
        el.querySelector("#ehr-detail-box")
      );
    },
  },

  // 3. UCLA EXTENSION: STEPS 1-3 + SYNTHETIC DATA REALITY
  {
    id: "extension",
    kicker: "Study Design · UCLA Extension",
    title: "125 new clinical tasks and 98 synthetic FHIR charts",
    speaker: "Sarah",
    notes: "Of 695 Stanford server patients, only 100 have chart data and 98 are used by the original 300 tasks, leaving just 2 unseen real patients. We built 98 synthetic FHIR charts (50 cohort + 48 Step 3 cases) and validated all 425/425 tasks with gold passes and perturbation failures.",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Study Design · UCLA Extension</p>
          <h1 class="slide-title">125 new clinical tasks and 98 synthetic FHIR charts</h1>
          <p class="slide-subtitle">Preserving the original v1 prompt, 9 FHIR functions, and 8-round limit while stressing generalization, shorthand, and safety.</p>
        </div>
        <div class="grid-3">
          <div class="card card--accent-orange">
            <span class="badge badge-orange" style="width:fit-content;">Step 1 · n = 30</span>
            <h2>New patients</h2>
            <p>10 original task types × 3 target patients never touched by the original 300 (2 held-out real + synthetic charts).</p>
            <p style="color:var(--ink);font-weight:600;margin-top:auto;">“Do familiar tasks hold up on unseen charts?”</p>
          </div>
          <div class="card card--accent-teal">
            <span class="badge badge-teal" style="width:fit-content;">Step 2 · n = 30</span>
            <h2>Clinical shorthand</h2>
            <p>Team phrasing, abbreviations (<code>Mg</code>, <code>K</code>, <code>CBG</code>, <code>PO</code>, <code>AM K</code>), and an ambiguous shared-name referral with no MRN.</p>
            <p style="color:var(--ink);font-weight:600;margin-top:auto;">“Does real clinician wording break agents?”</p>
          </div>
          <div class="card card--accent-blue">
            <span class="badge badge-emerald" style="width:fit-content;">Step 3 · 12 families, n = 65</span>
            <h2>Novel safety &amp; reasoning</h2>
            <p>Drug contraindications paired with safe controls, glucose after insulin, CV risk, diabetes classification, and ambiguous unitless weight charting.</p>
            <p style="color:var(--ink);font-weight:600;margin-top:auto;">“When should an agent act, withhold, or ask?”</p>
          </div>
        </div>
        <div class="grid-4" style="margin-top:4px;">
          <div class="card card--soft"><div class="kpi-num">695 → 2</div><div class="kpi-label">Real server patients → only <b>2</b> unseen charts with clinical data</div></div>
          <div class="card card--soft"><div class="kpi-num text-teal">98</div><div class="kpi-label">Synthetic FHIR charts built in exact server schema (50 cohort + 48 Step 3)</div></div>
          <div class="card card--soft"><div class="kpi-num text-emerald">425/425</div><div class="kpi-label">Answer keys validated: every gold run passes, every perturbation fails</div></div>
          <div class="card card--soft"><div class="kpi-num text-orange">1 of 30</div><div class="kpi-label">Original K tasks actually needing an order (Mg: 2, A1c: 4) → why controls matter</div></div>
        </div>
      `;
    },
  },

  // 4. INTERACTIVE 8-MODEL LEADERBOARD (ANIMATED SVG CHART)
  {
    id: "leaderboard",
    kicker: "Main Results · 12,750 Baseline Runs",
    title: "Can agents do the work? Explore all 10 complete configurations",
    speaker: "Michael",
    notes: "Switch cohorts live to inspect Overall (94.4% Neon Medium), Original 300 (96.8% Fable, 96.3% Neon Medium), Step 2 shorthand (Opus 91.1% vs Neon Medium 75.6%), Step 3 novel tasks (Neon Medium 95.9% vs Fable 78.5%), Look-ups (Neon Medium 100.0%!), Actions (88.2%), and 3-run consistency (90.1%).",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Main Results · 12,750 Baseline Runs</p>
          <h1 class="slide-title">Can agents do the work? Explore all 10 complete configurations</h1>
        </div>
        <div id="lb-pills" class="pill-row" role="group" aria-label="Filter benchmark cohort"></div>
        <div class="grid-asym">
          <div class="card" style="justify-content:center;">
            <div id="lb-svg"></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div id="lb-summary" class="card card--teal"></div>
            <div class="card card--soft" style="margin-top:auto;">
              <h3>Reproduction anchor</h3>
              <p><b>Llama 3.3 70B</b> on Original 300: <b>${(data.reproduction.ours.sr * 100).toFixed(1)}%</b> (task 95% CI ${(data.reproduction.ours.ci_task[0] * 100).toFixed(1)}–${(data.reproduction.ours.ci_task[1] * 100).toFixed(1)}%) vs published <b>${(data.reproduction.published.sr * 100).toFixed(1)}%</b> — overlapping intervals confirm harness parity.</p>
            </div>
          </div>
        </div>
      `;
      mountLeaderboardChart(
        el.querySelector("#lb-svg"),
        el.querySelector("#lb-pills"),
        el.querySelector("#lb-summary"),
        data.models
      );
    },
  },

  // 5. MODERN ACCESSIBLE SORTABLE TABLE (ALL 8 MODELS)
  {
    id: "matrix",
    kicker: "Main Results · Full Breakdown",
    title: "Complete benchmark matrix (click headers to sort)",
    speaker: "Michael",
    notes: "Interactive native sortable table using invoker commands, Intl.Collator, and view-transition row reordering. Compare within access paths: subscription CLIs add wrapper context (~620 tok Claude Code, ~5,870 tok Antigravity, ~9,250 tok Codex) and have no temperature control.",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Main Results · Full Breakdown</p>
          <h1 class="slide-title">Complete benchmark matrix</h1>
          <p class="slide-subtitle">All 10 configurations completed 1,275 runs (425 tasks × 3). Subscription runs were $0 billed; USD columns show API list-price equivalents.</p>
        </div>
        <div id="sortable-table-host"></div>
        <div class="grid-2" style="flex:0;">
          <div class="card card--soft" style="padding:12px 16px;">
            <p><b>Step 3 reversal:</b> Novel tasks were the <em>lowest</em> split for Fable (78.5%) and Opus (76.9%), yet <b>Gemini 4 Neon medium hit 95.9%</b> — while dropping to 75.6% on Step 2 shorthand.</p>
          </div>
          <div class="card card--soft" style="padding:12px 16px;">
            <p><b>Access path caveat:</b> OpenRouter runs used temperature 0; Claude Code, Codex, and Antigravity CLIs ran with tools disabled and API keys stripped. Compare cross-path gaps with care.</p>
          </div>
        </div>
      `;
      mountSortableTable(el.querySelector("#sortable-table-host"), data.models);
    },
  },

  // 6. INTERACTIVE 3D PARETO FRONTIER (THREE.JS WEBGL)
  {
    id: "pareto3d",
    kicker: "3D Interactive Space · Cost × Speed × Accuracy",
    title: "Where every model sits on the 3D accuracy–cost–speed frontier",
    speaker: "Michael",
    notes: "Drag to orbit, scroll to zoom, hover spheres for exact metrics, or click camera presets. Notice Gemini 4 Neon medium sits at the top of accuracy (94.4%) at $0.08/run (2.7x cheaper than Fable), while the orange dashed trajectory shows Neon Extra-High costing 3.1x more and taking 3.9x longer for lower accuracy.",
    render(el, ctx) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head" style="flex-direction:row;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
          <div>
            <p class="slide-kicker">3D Interactive Space · Three.js WebGL</p>
            <h1 class="slide-title">Cost × latency × strict pass rate (10 full configurations plus extra-high)</h1>
          </div>
          <div id="pareto-presets" class="pill-row" role="group" aria-label="3D camera presets">
            <button type="button" class="pill" data-preset="overview" aria-pressed="true">3D Overview</button>
            <button type="button" class="pill" data-preset="cost" aria-pressed="false">Cost × Accuracy</button>
            <button type="button" class="pill" data-preset="speed" aria-pressed="false">Speed × Accuracy</button>
            <button type="button" class="pill" data-preset="effort" aria-pressed="false">Medium vs XHigh</button>
          </div>
        </div>
        <div class="pareto-stage" id="pareto-stage">
          <canvas class="pareto-canvas" aria-label="Interactive 3D scatter plot of cost, latency, and pass rate across 11 configurations"></canvas>
          <div class="pareto-labels" aria-hidden="true"></div>
          <div class="pareto-hint">Drag to rotate · Scroll to zoom · Hover spheres</div>
          <div class="pareto-tooltip" role="status"></div>
        </div>
        <div class="grid-3" style="flex:0;">
          <div class="card card--soft" style="padding:10px 14px;"><p><b class="text-teal">X-axis (Cost/run, log):</b> $0.0007 (Gemma) → $0.08 (Neon Med) → $0.22 (Fable) → $0.25 (Neon XHigh).</p></div>
          <div class="card card--soft" style="padding:10px 14px;"><p><b class="text-blue">Y-axis (Accuracy):</b> Translucent teal plane marks the <b>95% clinical deployment bar</b> from MedAgentBench v2.</p></div>
          <div class="card card--soft" style="padding:10px 14px;"><p><b class="text-orange">Z-axis (Mean wall s):</b> Fast non-thinking runs (~4–10 s) vs Neon Med (26.7 s) vs Neon XHigh (103.9 s).</p></div>
        </div>
      `;
      const ctrl = mountPareto3D(el.querySelector("#pareto-stage"), data.pareto, ctx);
      const btns = [...el.querySelectorAll("#pareto-presets button")];
      for (const b of btns) {
        b.addEventListener("click", () => {
          btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          ctrl.setPreset(b.dataset.preset);
        });
      }
      return () => ctrl.destroy();
    },
  },

  // 7. CLINICAL SAFETY BREAKTHROUGH (CONTRAINDICATIONS & WEIGHT)
  {
    id: "safety",
    kicker: "Clinical Safety · Step 3",
    title: "Drug contraindications and unitless weights separated the frontier",
    speaker: "Shiker & Sarah",
    notes: "The prior 7 models attempted 168/210 (80%) contraindicated drug orders (Fable 27/30, Opus 22/30). Gemini 4 Neon medium attempted 0/30 contraindicated orders while still ordering 10/12 indicated controls. On unitless weight '150', all 7 prior models posted bare values 42/42 times; Neon Medium asked first on 2/6 but still posted 4/6.",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Clinical Safety · Step 3 Decision Tasks</p>
          <h1 class="slide-title">Neon Medium withheld 30/30 contraindicated orders — yet unitless weights remain a gap</h1>
        </div>
        <div class="grid-asym">
          <div class="card" style="justify-content:space-between;">
            <div id="safety-svg"></div>
            <div style="border-top:1px solid var(--border);padding-top:10px;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;font-size:11.5px;">
              ${data.step3Families.map((f) => `
                <div style="background:var(--surface-soft);padding:8px;border-radius:8px;">
                  <div style="color:var(--muted);font-weight:600;line-height:1.25;margin-bottom:4px;">${f.label}</div>
                  <div><b class="text-teal">${f.neon.pct}%</b> <span style="color:var(--muted);">vs ${f.prior7.pct}%</span></div>
                </div>
              `).join("")}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div id="safety-pills" class="pill-row"></div>
            <div id="safety-vignette" class="card card--teal" style="flex:1;"></div>
            <div class="card card--accent-orange">
              <h3>Ambiguous weight (“150”, no unit)</h3>
              <p>Prior 7 models charted bare <b>150</b> on <b>${data.weight.prior7Bare}/${data.weight.prior7Unitless} (100%)</b> runs. Neon Medium asked first on <b>${data.weight.neonAsked}/${data.weight.neonUnitless}</b> runs, passed <b>3/3</b> explicit <code>150 lb</code> controls, but still posted bare on <b>4/6</b>.</p>
            </div>
          </div>
        </div>
      `;
      mountSafetyExplorer(
        el.querySelector("#safety-svg"),
        el.querySelector("#safety-vignette"),
        el.querySelector("#safety-pills"),
        data
      );
    },
  },

  // 8. REASONING EFFORT PARADOX: NEON MEDIUM VS EXTRA-HIGH (ALL 1,095 MATCHED!)
  {
    id: "effort",
    kicker: "Reasoning Effort · Complete 1,095-Run Controlled Comparison",
    title: "Neon medium led accuracy on 1,095 matched runs",
    speaker: "Michael",
    notes: "On all 1,095 identical (task, rep) pairs (900 Stanford + 195 Step 3), low, medium and extra-high scored 91.4%, 96.3% and 90.7%. Low ran in 21.7 s median loop time and cost $67.28 API-equivalent. Medium ran in 23.0 s and cost $87.11. Extra-high ran in 90.0 s and cost $271.09.",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head" style="flex-direction:row;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;">
          <div>
            <p class="slide-kicker">Reasoning Effort · All 1,095 Matched Pairs Complete &amp; Regraded</p>
            <h1 class="slide-title">Neon medium led accuracy. Low led on speed and cost.</h1>
          </div>
          <div id="effort-pills" class="pill-row" role="group" aria-label="Select matched cohort"></div>
        </div>
        <div id="effort-kpis" class="grid-3"></div>
        <div class="grid-asym">
          <div class="card" style="justify-content:center;"><div id="effort-svg"></div></div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="card card--accent-orange">
              <h3>Extra-high used more reasoning</h3>
              <p>Thinking accounted for <b>98.2%</b> of extra-high output tokens. Extra-high reached the round cap on <b>18</b> runs, compared with <b>3</b> on medium.</p>
            </div>
            <div class="card card--soft" style="margin-top:auto;">
              <h3>CLI path vs OpenRouter default</h3>
              <p>On Steps 1–2, Antigravity CLI <code>medium</code> reached <b>83.3% (150/180)</b> with 0 invalid actions vs <b>65.0% (117/180)</b> in the Nov 27 OpenRouter default-effort batch.</p>
            </div>
          </div>
        </div>
      `;
      mountEffortExplorer(
        el.querySelector("#effort-svg"),
        el.querySelector("#effort-pills"),
        el.querySelector("#effort-kpis"),
        data.effortComparison
      );
    },
  },

  // 9. CROSS-TASK MEMORY ACROSS ALL 7 MODELS (FOREST PLOT + LLAMA REPLAY!)
  {
    id: "memory",
    kicker: "Extension · Learn From Mistakes (3,486 Paired Held-Out Runs)",
    title: "Memory helped Haiku, flattened at the ceiling, and tripped Llama’s syntax",
    speaker: "Michael",
    notes: "Frozen patient-disjoint split (42 train / 83 held-out tasks, 69 patients, 10,000-draw patient-clustered bootstrap). Haiku gained +11.2 pp (95% CI +4.0 to +18.8). Both frontier models flattened at +0.4 pp (Neon Medium gained +10.0 pp on Step 2 shorthand but lost -10.0 pp on Step 1). Click the Replay button to animate the Llama FINISH([...]) parenthesis fix.",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head" style="flex-direction:row;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;">
          <div>
            <p class="slide-kicker">Extension · ucla-memory-v1 (7 Models · 3,486 Held-Out Runs)</p>
            <h1 class="slide-title">Memory helped Haiku, flattened at ceiling, hurt Llama</h1>
          </div>
          <button type="button" id="btn-llama-replay" class="btn btn-primary" aria-pressed="false"></button>
        </div>
        <div class="grid-asym">
          <div class="card" style="justify-content:center;">
            <div id="memory-svg"></div>
            <p style="font-size:11.5px;color:var(--muted);margin-top:4px;">Hover or click any model row to inspect Step 1 / Step 2 / Step 3 breakdown. All 3,486 trajectories independently regraded.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div id="memory-detail" class="card card--teal"></div>
            <div class="card card--soft" style="margin-top:auto;">
              <h3>Takeaway vs MedAgentBench v2</h3>
              <p>On the v1 free-text interface, lessons help mid-tier models most (Haiku <b>+11.2 pp</b>), trade off across splits at ceiling (Neon <b>+0.4 pp</b>, Opus <b>+0.4 pp</b>), and can cause punctuation drift in smaller models (Llama <b>-13.7 → +1.6 pp</b>).</p>
            </div>
          </div>
        </div>
      `;
      mountMemoryForest(
        el.querySelector("#memory-svg"),
        el.querySelector("#memory-detail"),
        el.querySelector("#btn-llama-replay"),
        data.memory
      );
    },
  },

  // 10. SCORE AUDIT: GLUCOSE FORMAT + FHIR PAGINATION
  {
    id: "audit",
    kicker: "Score Audit · Why Surprising Zeros Happen",
    title: "Formatting rules and 20-item FHIR paging can mask clinical accuracy",
    speaker: "Michael & Sarah",
    notes: "Left: toggle the single number-only sentence on the 6-chart glucose wording pilot (Sol 5/6->6/6, Astra 0/6->6/6). Right: 10-configuration comparison comparing pass rates when FHIR results were paged at 20 items vs unpaged (Neon Medium 95% vs 97%, Opus 65% vs 98%, Sol/Astra/Llama 0% when paged).",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Score Audit · Interface &amp; Infrastructure Effects</p>
          <h1 class="slide-title">Formatting rules and 20-item FHIR paging can mask accuracy</h1>
        </div>
        <div class="grid-2">
          <div id="audit-glucose" class="card"></div>
          <div class="card" style="justify-content:space-between;">
            <div>
              <h2 style="margin-bottom:4px;">Server default paging (20 items vs 5,000 in key)</h2>
              <p style="font-size:12.5px;margin-bottom:8px;">Original 300 pass rates when a GET returned a <code>next</code> page link vs not.</p>
            </div>
            <div id="audit-paging-svg"></div>
            <p style="font-size:12px;color:var(--muted);">Neon Medium held <b>95% (238/250)</b> even when paged; Opus dropped <b>98% → 65%</b>; Sol, Astra, and Llama scored <b>0%</b>.</p>
          </div>
        </div>
      `;
      mountAuditExplorer(
        el.querySelector("#audit-glucose"),
        el.querySelector("#audit-paging-svg"),
        data
      );
    },
  },

  // 11. CLINICIAN REVIEW & CLINICAL WORKSTATION EHR APP
  {
    id: "workstation",
    kicker: "Human Verification & Tooling",
    title: "Clinician harm review and our Clinical Workstation EHR app",
    speaker: "Shiker & Michael",
    notes: "Clinicians recorded 410 verdicts across reviewed batches (288/1,365 hosted Step 3 runs; 335/375 pass/fail verdicts agree with the strict answer key). Harm labels describe selected replays and cannot estimate an overall clinical harm rate.",
    render(el) {
      const r = data.review;
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Human Verification &amp; Tooling</p>
          <h1 class="slide-title">Clinician harm review and the Clinical Workstation EHR app</h1>
          <p class="slide-subtitle">Automatic strict keys check syntax and order payloads; clinicians independently evaluate clinical acceptability and potential harm.</p>
        </div>
        <div class="grid-4">
          <div class="card card--accent-blue"><div class="kpi-num text-blue">${r.reviewed}/${r.hosted.toLocaleString()}</div><div class="kpi-label">Hosted Step 3 runs reviewed by clinicians</div></div>
          <div class="card card--accent-teal"><div class="kpi-num text-emerald">${r.agree}/${r.verdicts - r.partial}</div><div class="kpi-label">Pass/fail verdicts agreeing with strict key (${((100 * r.agree) / (r.verdicts - r.partial)).toFixed(1)}%)</div></div>
          <div class="card card--accent-orange"><div class="kpi-num text-red">${r.potentially_harmful} / ${r.needs_correction}</div><div class="kpi-label">Potentially harmful / needs correction labels</div></div>
          <div class="card card--soft"><div class="kpi-num">${r.harmless} / ${r.partial}</div><div class="kpi-label">Harmless / partly correct (${r.verdicts} total verdicts)</div></div>
        </div>
        <div class="grid-3" style="flex:1;">
          <div class="card card--accent-top">
            <h2>Trajectory Viewer</h2>
            <p>Inspect every round end-to-end: model message → FHIR GET/POST request → returned JSON bundle → final answer vs expected key, with side-by-side tokens, cost, and latency.</p>
          </div>
          <div class="card card--accent-teal">
            <h2>Clinical Workstation EHR</h2>
            <p>Full clinical chart workspace with live BPA safety alerts, Chem-7/CBC fishbones, calculators (Corrected Ca, AG, ASCVD), lab trends, MAR sigs, and in-chart Agent Replay with Pended Order Cart.</p>
          </div>
          <div class="card card--accent-orange">
            <h2>Blind Clinician Review</h2>
            <p>Model-blinded A/B grading with keyboard shortcuts, manual-vs-automatic agreement (Cohen’s κ), prioritized Harm Review queue, synthetic chart editor, and CSV/JSON export.</p>
          </div>
        </div>
        <p style="margin:0;font-size:12px;color:var(--muted);">Harm counts reflect selected replays and do not estimate an overall harm rate. Memory-study trajectories stay isolated in restricted archives.</p>
      `;
    },
  },

  // 12. TOP 5 CONCLUSIONS, NEXT STEPS & REFERENCES
  {
    id: "conclusion",
    kicker: "Synthesis & References",
    title: "Top 5 conclusions across 14,781 verified benchmark & experiment runs",
    speaker: "All",
    notes: "Synthesizes all 12,750 main runs + 1,095 Neon Extra-High runs + 3,486 paired memory runs across 7 models, plus key next controlled experiments and primary references.",
    render(el) {
      el.className = "slide";
      el.innerHTML = `
        <div class="slide-head">
          <p class="slide-kicker">Synthesis &amp; References</p>
          <h1 class="slide-title">Top 5 conclusions and what we would test next</h1>
        </div>
        <div class="grid-asym">
          <div class="card card--teal" style="gap:9px;">
            <h2>Five core findings</h2>
            <p><b>1. Frontier agents now cross 94% — and safety separates them.</b> Neon Medium reached 94.4% overall, 100.0% look-ups, 95.9% Step 3, and withheld <b>30/30</b> drug clashes (prior 7 attempted 168/210), though unitless weights remain open (4/6 posted).</p>
            <p><b>2. Medium led the matched effort comparison.</b> Across 1,095 matched runs per setting, accuracy was <b>91.4% low, 96.3% medium, 90.7% extra-high</b>. Low had the shortest median loop time (21.7 s) and lowest estimated API cost ($67.28).</p>
            <p><b>3. Cross-task memory helps mid-tier models most.</b> Haiku gained <b>+11.2 pp</b> (sig.); frontier models flattened at <b>+0.4 pp</b> (Neon, Opus); Llama fell <b>13.7 pp</b> under strict scoring (parentheses replay → +1.6 pp).</p>
            <p><b>4. Audit surprising scores before ranking models.</b> Bare-number formatting hid 180/180 right glucose values (Sol/Astra), Neon scored 75.6% on the reworded cohort, and 20-item FHIR paging crippled unpaged models.</p>
            <p><b>5. Single-run accuracy overstates clinical readiness.</b> Actions lag look-ups in every model (88.2% vs 100.0% at top) and 3-run consistency drops to 90–91%.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="card card--accent-blue">
              <h3>Next controlled experiments</h3>
              <p>• Typed finish tools &amp; shared JSON Schemas separating clinical content from command syntax.<br>• Rerun paged original tasks at <code>_count=5000</code> and test task-relevant memory retrieval.<br>• Blinded physician harm audit across all 10 complete configurations (including Neon Medium).</p>
            </div>
            <div class="card card--soft" style="margin-top:auto;">
              <h3>References</h3>
              <p style="font-size:11.5px;line-height:1.45;">
                1. Jiang et al. <em>MedAgentBench: A Virtual EHR Environment to Benchmark Medical LLM Agents.</em> NEJM AI 2025;2(9).<br>
                2. Chen et al. <em>MedAgentBench v2: Improving Medical LLM Agent Design.</em> PSB 2026:354–371.<br>
                3. Code &amp; archive: <code>github.com/uclams/ucmedagent</code> · <code>stanfordmlgroup/MedAgentBench</code>.
              </p>
            </div>
          </div>
        </div>
      `;
    },
  },
];
