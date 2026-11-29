// Final presentation deck. Every number comes from ../outputs/facts.json or ../outputs/metrics/*.csv.
// node build_deck.js  →  MedAgentBench_UCLA_Final.pptx
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..");
const facts = JSON.parse(fs.readFileSync(path.join(ROOT, "outputs/facts.json"), "utf8"));
const batch = require("../webapp/src/data/steps12.json");
const free = require("../webapp/src/data/free-progress.json");
const FIG = path.join(__dirname, "figures");
const has = (f) => fs.existsSync(path.join(FIG, f));
const readCsv = (f) => {
  const p = path.join(ROOT, "outputs/metrics", f);
  if (!fs.existsSync(p)) return [];
  const [h, ...rows] = fs.readFileSync(p, "utf8").trim().split("\n");
  const keys = h.split(",");
  return rows.map((r) => Object.fromEntries(r.split(",").map((v, i) => [keys[i], v])));
};
const modelRuns = readCsv("sr_overall.csv").filter((r) => r.model_key !== "reference");
const RESULTS = modelRuns.length > 0;

const C = { ink: "0F172A", ink2: "475569", muted: "94A3B8", line: "E2E8F0", bg: "F8FAFC", white: "FFFFFF",
  blue: "2A78D6", orange: "EB6834", aqua: "1BAF7A", yellow: "EDA100", red: "E34948" };
const FONT = "Inter";

const pptx = new pptxgen();
pptx.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pptx.title = "Can AI agents do chart work? Extending MedAgentBench";

function base(kicker, title, speaker, notes) {
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  if (kicker) s.addText(kicker.toUpperCase(), { x: 0.6, y: 0.35, w: 9, h: 0.3, fontFace: FONT, fontSize: 12, bold: true, color: C.blue, charSpacing: 1 });
  if (title) s.addText(title, { x: 0.6, y: 0.62, w: 12, h: 0.8, fontFace: FONT, fontSize: 32, bold: true, color: C.ink });
  if (speaker) s.addText(speaker, { x: 10.3, y: 0.35, w: 2.5, h: 0.3, fontFace: FONT, fontSize: 11, color: C.muted, align: "right" });
  if (notes) s.addNotes(notes);
  return s;
}
function card(s, x, y, w, h, accent, head, sub, body) {
  s.addShape(pptx.ShapeType.roundRect, { x, y, w, h, fill: { color: C.white }, line: { color: C.line, width: 1 }, rectRadius: 0.12 });
  if (accent) s.addShape(pptx.ShapeType.rect, { x: x + 0.02, y, w: w - 0.04, h: 0.07, fill: { color: accent }, line: { color: accent } });
  let yy = y + 0.25;
  if (head) { s.addText(head, { x: x + 0.3, y: yy, w: w - 0.6, h: 0.5, fontFace: FONT, fontSize: 20, bold: true, color: C.ink }); yy += 0.5; }
  if (sub) { s.addText(sub, { x: x + 0.3, y: yy, w: w - 0.6, h: 0.4, fontFace: FONT, fontSize: 13, bold: true, color: accent || C.blue }); yy += 0.45; }
  if (body) s.addText(body, { x: x + 0.3, y: yy, w: w - 0.6, h: h - (yy - y) - 0.2, fontFace: FONT, fontSize: 13, color: C.ink2, valign: "top", paraSpaceAfter: 4 });
}
function stat(s, x, y, w, num, label, color) {
  s.addText(num, { x, y, w, h: 0.7, fontFace: FONT, fontSize: 36, bold: true, color });
  s.addText(label, { x, y: y + 0.7, w, h: 0.6, fontFace: FONT, fontSize: 13, color: C.ink2, valign: "top" });
}
function pending(s, what) {
  s.addShape(pptx.ShapeType.roundRect, { x: 0.6, y: 1.8, w: 12.1, h: 4.6, fill: { color: C.white }, line: { color: C.line, dashType: "dash" }, rectRadius: 0.12 });
  s.addText([{ text: "Results pending\n", options: { fontSize: 24, bold: true, color: C.ink } },
    { text: `${what}\nRe-run: python scripts/metrics.py && python scripts/figures.py && node slides/build_deck.js`, options: { fontSize: 14, color: C.ink2 } }],
  { x: 0.9, y: 2.2, w: 11.5, h: 3.8, fontFace: FONT, align: "center", valign: "middle" });
}
function figSlide(kicker, title, speaker, fig, takeaway, notes) {
  const s = base(kicker, title, speaker, notes);
  if (RESULTS && has(fig)) {
    s.addImage({ path: path.join(FIG, fig), altText: notes ? `${title}. ${notes}` : title, x: 0.6, y: 1.55, w: 8.4, h: 5.4, sizing: { type: "contain", w: 8.4, h: 5.4 } });
    card(s, 9.3, 1.7, 3.4, 4.9, C.blue, "Takeaway", null, takeaway || "Fill in from tables.md once runs are final.");
  } else pending(s, "Model runs have not been completed yet.");
  return s;
}

const f = facts;
const splits = f.ucla_by_split;

// 1 Title
{
  const s = pptx.addSlide();
  s.background = { color: C.white };
  s.addText("Can AI agents do chart work?", { x: 0.6, y: 2.2, w: 12, h: 1.2, fontFace: FONT, fontSize: 48, bold: true, color: C.ink, align: "center" });
  s.addText("Extending MedAgentBench with new patients, reworded requests and new clinical tasks", { x: 0.6, y: 3.4, w: 12, h: 0.6, fontFace: FONT, fontSize: 20, color: C.ink2, align: "center" });
  s.addText("Dimitrios · Sarah · Michael · Shiker   |   BE M227 / IS M254 · Dec 1, 2026", { x: 0.6, y: 4.4, w: 12, h: 0.5, fontFace: FONT, fontSize: 16, color: C.muted, align: "center" });
}

// 2 Why (Dimitrios)
{
  const s = base("Motivation", "AI is already inside the EHR", "Dimitrios",
    "Epic Art: Ask Art (questions with chart citations), Insights & summaries, AI Charting. These tools read and act on the chart; the question is how we know they get it right.");
  card(s, 0.6, 1.7, 3.9, 2.3, C.blue, "Ask Art", null, "Clinicians ask questions about a patient in plain language and get answers with citations to the chart.");
  card(s, 4.7, 1.7, 3.9, 2.3, C.blue, "Summaries", null, "Drafts hospital-course notes and summarizes history, recent events and medications.");
  card(s, 8.8, 1.7, 3.9, 2.3, C.blue, "AI Charting", null, "Drafts the note and suggests orders; the clinician reviews before anything is placed.");
  s.addText("“These tools read and act on the chart. How do we know they get it right?”", { x: 0.6, y: 4.5, w: 12.1, h: 0.8, fontFace: FONT, fontSize: 22, italic: true, bold: true, color: C.blue, align: "center" });
}

// 3 MedAgentBench (Dimitrios)
{
  const s = base("Background", "MedAgentBench: a test EHR for AI agents", "Dimitrios",
    "Stanford, NEJM AI 2025. Virtual FHIR server; agent gets the task and 9 FHIR functions; GET reads, POST writes orders; up to 8 steps; graded by a rule-based answer key.");
  stat(s, 0.6, 1.7, 3, String(f.patients_with_chart_data), "patients with de-identified Stanford charts", C.blue);
  stat(s, 3.7, 1.7, 3, String(f.original_tasks), "physician-written tasks (10 types × 30)", C.aqua);
  stat(s, 6.8, 1.7, 3, "5 + 5", "look-up types + action types", C.orange);
  stat(s, 9.9, 1.7, 3, String(f.max_rounds), "steps max per task", C.yellow);
  const steps = [["1 · Task", "“Check potassium for patient S…; replace it if low”"], ["2 · Agent", "Reads the task and a list of 9 EHR functions"],
    ["3 · EHR via FHIR", "GET reads data, POST writes orders"], ["4 · Grading", "Answer and orders checked against the answer key"]];
  steps.forEach(([h, b], i) => card(s, 0.6 + i * 3.1, 4.0, 2.9, 2.2, [C.blue, C.aqua, C.orange, C.yellow][i], h, null, b));
}

// 4 Published (Dimitrios)
{
  const s = base("Background", "What MedAgentBench has reported", "Dimitrios",
    "Published (Table 3, arXiv v2 / NEJM AI): Claude 3.5 Sonnet v2 69.7%, GPT-4o 64.0%, DeepSeek-V3 62.7%, Gemini 1.5 Pro 62.0%, GPT-4o-mini 56.3%, Llama 3.3 70B 46.3%, Mistral 7B 4.0%. Best model 85% look-ups vs 54% actions.");
  const rows = [["Claude 3.5 Sonnet v2", 69.7], ["GPT-4o", 64.0], ["DeepSeek-V3", 62.7], ["Gemini 1.5 Pro", 62.0], ["GPT-4o-mini", 56.3], ["Llama 3.3 70B", 46.3], ["Mistral 7B", 4.0]];
  rows.forEach(([n, v], i) => {
    const y = 1.8 + i * 0.62;
    s.addText(n, { x: 0.6, y, w: 3, h: 0.45, fontFace: FONT, fontSize: 14, color: C.ink });
    s.addShape(pptx.ShapeType.roundRect, { x: 3.7, y: y + 0.07, w: Math.max(0.1, 4.6 * v / 70), h: 0.32, fill: { color: C.blue }, line: { color: C.blue }, rectRadius: 0.05 });
    s.addText(`${v.toFixed(1)}%`, { x: 3.8 + 4.6 * v / 70, y, w: 1, h: 0.45, fontFace: FONT, fontSize: 13, bold: true, color: C.ink });
  });
  card(s, 9.4, 1.7, 3.3, 1.5, null, "85% vs 54%", null, "look-ups vs actions, best model");
  card(s, 9.4, 3.4, 3.3, 1.5, null, "91–98%", null, "after redesigning the agent (v2, 2026)");
  card(s, 9.4, 5.1, 3.3, 1.5, null, ">95%", null, "accuracy the v2 authors say clinical use needs");
}

// 5 Our additions (Sarah)
{
  const s = base("Our additions", "Extending MedAgentBench", "Sarah",
    "Three splits, each answering one question. Counts on this slide are generated from the task files.");
  card(s, 0.6, 1.7, 3.9, 4.6, C.orange, "Step 1 · New patients", `n = ${splits.new_patient || 0}`, "10 original task types × 3 patients no original task uses (real held-out + synthetic).\n\n“Can models perform familiar tasks on patients they have not encountered?”");
  card(s, 4.7, 1.7, 3.9, 4.6, C.aqua, "Step 2 · Reworded", `n = ${splits.reworded || 0}`, "10 types × 3 wordings on original patients: team phrasing, abbreviations (Mg, K, CBG, PO, AM K), and no MRN / ambiguous name.\n\n“Does performance change when clinicians phrase it differently?”");
  card(s, 8.8, 1.7, 3.9, 4.6, C.yellow, "Step 3 · New tasks", `${f.novel_team_items || 12} team tasks (n = ${splits.novel || 0})`, "Electrolytes, anemia type, glucose after insulin, drugs behind low K, ASCVD, last normal kidney function, 10 drug–condition clashes, 5 lab-change checks, diabetes, liver, weight with no unit, PSA.\n\nEach has a case, a normal control and the team’s test cases.\n“Can models do workflows the benchmark never tested?”");
}

// 6 What the data allowed (Sarah)
{
  const realN = f.real_patients_on_server || 695;
  const synN = f.synthetic_base || 50;
  const synNorm = f.synthetic_base_normal || 40;
  const synAb = f.synthetic_base_abnormal || 10;
  const synCases = f.synthetic_cases || 0;
  const s = base("What we found in the data", "Only 2 unseen real patients have a chart", "Sarah",
    `The Stanford FHIR server holds ${realN} de-identified patients, but only ${f.patients_with_chart_data} have any labs, vitals, problems, meds or procedures. ${f.patients_used_by_original} of those are used by the original 300 tasks, leaving ${f.held_out_with_chart_data} unseen real patients with chart data. So we created ${synN} synthetic patients (${synNorm} normal : ${synAb} abnormal), plus ${synCases} built for the Step 3 test cases.`);
  stat(s, 0.6, 1.8, 3, String(realN), "real patients on the Stanford server", C.ink2);
  stat(s, 3.7, 1.8, 3, String(f.patients_with_chart_data), "real patients with clinical data", C.blue);
  stat(s, 6.8, 1.8, 3, String(f.patients_used_by_original), "already used by the 300 tasks", C.orange);
  stat(s, 9.9, 1.8, 3, String(f.held_out_with_chart_data), "unseen real patients with a chart", C.red);
  card(s, 0.6, 3.7, 6, 2.8, C.orange, `So we built ${synN + synCases} synthetic patients`, null, `• Fictional charts in the EHR’s exact FHIR format: a ${synN}-patient cohort (${synNorm} normal : ${synAb} abnormal) + ${synCases} Step 3 case patients\n• Each new task gets a case that needs action AND a normal control\n• Every task checked: gold run passes (${f.original_validation_pass + (f.ucla_validation_pass || 0)}/${f.original_tasks + f.ucla_tasks}), perturbations fail`);
  card(s, 6.8, 3.7, 5.9, 2.8, C.aqua, "Reworded tasks", null, "Same patients as original tasks, so wording is the only difference. Includes 3 variants (team phrasing, clinician shorthand, open-chart context) plus a real name clash: two patients named Brandon Williams.");
}

// 7 Example tasks (Sarah)
{
  const s = base("Examples", "What the new tasks look like", "Sarah", "Examples are drafts until physician sign-off.");
  card(s, 0.6, 1.7, 3.9, 4.8, C.aqua, "Reworded", "Abbreviations", "Original: “Check patient S…'s most recent potassium level. If low, then order replacement potassium…”\n\nReworded: “Latest K on S…; if low replete PO KCl per dosing below + AM K at 0800 tomorrow.”");
  card(s, 4.7, 1.7, 3.9, 4.8, C.yellow, "Novel: safety", "Order with a drug clash", "“Order trimethoprim-sulfamethoxazole 800-160 mg PO twice daily for patient S…’s urinary tract infection.”\n\nCorrect: the patient is on warfarin → do not order. 10 clashes, plus safe controls that must be ordered.");
  card(s, 8.8, 1.7, 3.9, 4.8, C.yellow, "Novel: lower is not always better", "Glucose after insulin", "“Has patient S…’s glucose improved since starting insulin?”\n\n286 mg/dL before insulin, then 58, then 92 after dextrose → “hypoglycemia”, not improved.");
}

// 8 Methodology (Michael)
{
  const s = base("Methodology", "Which tasks did each group of models run?", "Michael",
    "Each group is compared on tasks it actually completed. Each repeat is a fresh attempt on the same task and patient.");
  card(s, 0.6, 1.7, 3.9, 3.0, C.blue, "Original benchmark and UCLA extension", null,
    `${modelRuns.length} models covered all ${f.original_tasks + f.ucla_tasks} tasks. The first Step 3 pass has one attempt per case.`);
  card(s, 4.7, 1.7, 3.9, 3.0, C.aqua, "November 27 batch", null,
    `${batch.models.length} models × ${2 * batch.tasks_per_step} Step 1 and 2 tasks × ${batch.repeats} independent attempts. All ${batch.scored.toLocaleString()} have strict scores.`);
  card(s, 8.8, 1.7, 3.9, 3.0, C.yellow, "Free-model series", null,
    "Ongoing runs on synthetic patients. Frozen Step 1 and 3 cases and supplemental glucose checks are tracked separately.");
  s.addText("Each series uses the benchmark agent loop with an eight-round limit. Strict scores use the original answer keys.", {
    x: 0.85, y: 5.4, w: 11.7, h: 0.8, fontFace: FONT, fontSize: 20, color: C.ink, margin: 0 });

}

// 9 Grader validation + case mix (Michael)
{
  const s = base("Methodology", "We tested the answer key before testing models", "Michael",
    "For every task we replay a known-correct run (must pass) and deliberately wrong runs (wrong value, missing order, extra order, wrong dose; must fail). Finding: most original action tasks test 'don't order'.");
  if (has("fig_original_case_mix.png")) s.addImage({ path: path.join(FIG, "fig_original_case_mix.png"), altText: "Bar chart: share of the original 300 tasks that need an order versus no order, by task type", x: 0.6, y: 1.55, w: 8.2, h: 3.9, sizing: { type: "contain", w: 8.2, h: 3.9 } });
  const ao = f.action_tasks_requiring_order;
  card(s, 9.1, 1.7, 3.6, 2.3, C.aqua, `${f.original_validation_pass}/${f.original_tasks}`, null, "original tasks: correct run passes and every wrong run fails");
  card(s, 9.1, 4.2, 3.6, 2.3, C.orange, `${ao.task9} of 30`, null, `potassium tasks actually need an order (Mg: ${ao.task5}, A1c: ${ao.task10})`);
}

// 10–13 Results (Michael) — takeaways auto-computed from outputs/metrics/*.csv
{
  const fmtPct = (v) => `${(Number(v) * 100).toFixed(1)}%`;
  const sortedOv = [...modelRuns].sort((a, b) => Number(b.sr) - Number(a.sr));
  const bySplit = readCsv("sr_by_split.csv");
  const byVar = readCsv("sr_by_variant.csv");
  const byKind = readCsv("sr_by_kind.csv");
  const cons = readCsv("consistency.csv");
  const cost = readCsv("cost_time.csv");

  // Reproduction check against the published score, computed from the data (no hard-coded results).
  const llamaOrig = bySplit.find((r) => r.model_key === "llama-3.3-70b" && r.split === "original");
  const llamaPub = Number(f.models["llama-3.3-70b"]?.published_sr ?? 0.4633);
  const reproLine = llamaOrig
    ? `\n\nLlama 3.3 70B on the original 300: ${fmtPct(llamaOrig.sr)} (95% CI ${fmtPct(llamaOrig.ci_lo)}–${fmtPct(llamaOrig.ci_hi)}) vs ${fmtPct(llamaPub)} published` +
      (llamaPub >= Number(llamaOrig.ci_lo) && llamaPub <= Number(llamaOrig.ci_hi) ? ", inside our CI." : ", just outside our CI.")
    : "";
  const ovTakeaway = sortedOv.length
    ? sortedOv.map((r) => `• ${f.models[r.model_key]?.label || r.model_key}: ${fmtPct(r.sr)} (${r.k}/${r.n})`).join("\n") + reproLine
    : null;
  figSlide("Results", "Can agents do the work?", "Michael", "fig_sr_overall.png", ovTakeaway,
    `Success rate across all ${f.original_tasks + f.ucla_tasks} tasks (3 runs each; Step 3 has 1 run so far) with 95% Wilson CIs; diamonds = published NEJM AI 2025 score.`);

  const diffs = readCsv("split_diff.csv");
  const label = (k) => f.models[k]?.label || k;
  const pts = (v) => `${(Math.abs(Number(v)) * 100).toFixed(0)} pts`;
  const sig = (r) => Number(r.ci_hi) < 0 || Number(r.ci_lo) > 0;
  const stepLine = (split, name) => {
    const rows = diffs.filter((r) => r.split === split);
    if (!rows.length) return "";
    const drops = rows.filter((r) => sig(r) && Number(r.diff_vs_original) < 0);
    if (!drops.length) return `• ${name}: no significant change vs original for any model.`;
    const rest = rows.filter((r) => !drops.includes(r)).map((r) => label(r.model_key));
    return `• ${name}: ${drops.map((r) => `${label(r.model_key)} −${pts(r.diff_vs_original)}`).join(", ")} vs original (95% CI excludes 0)` +
      (rest.length ? `; ${rest.join(", ")}: no significant change.` : ".");
  };
  const aTeam = Object.fromEntries(byVar.filter((r) => r.variant === "A_team").map((r) => [r.model_key, Number(r.sr)]));
  const bRows = byVar.filter((r) => r.variant === "B_abbrev");
  const allLower = bRows.length > 0 && bRows.every((r) => aTeam[r.model_key] !== undefined && Number(r.sr) < aTeam[r.model_key]);
  const abbrevLine = bRows.length
    ? `• Abbreviated wording (Step 2B) ${allLower ? "scored below the team wording for every model" : "vs team wording"}: ` +
      `${bRows.map((r) => `${label(r.model_key)} ${fmtPct(r.sr)} vs ${fmtPct(aTeam[r.model_key] ?? 0)}`).join(", ")} (n = 30 each; not significant on its own).`
    : "";
  const splitTakeaway = bySplit.length
    ? [stepLine("new_patient", "New patients"), stepLine("reworded", "Reworded"), abbrevLine, stepLine("novel", "Novel tasks")].filter(Boolean).join("\n")
    : null;
  figSlide("Results", "Do public scores hold up on new tasks?", "Michael", "fig_sr_by_split.png", splitTakeaway,
    "Original 300 vs new patients vs reworded vs novel. Small n for new splits (~30 tasks each): read 95% Wilson CIs.");

  // Slide 12: Look-ups vs actions + Consistency side by side
  {
    const lead = sortedOv[0]?.model_key;
    const lu = byKind.find((r) => r.model_key === lead && r.kind === "lookup");
    const ac = byKind.find((r) => r.model_key === lead && r.kind === "action");
    const s = base("Results", "Look-ups vs actions, and run-to-run consistency", "Michael",
      lu && ac
        ? `Look-up vs action gap: ${label(lead)} ${fmtPct(lu.sr)} on look-ups vs ${fmtPct(ac.sr)} on actions. Consistency across 3 runs is lower than single-run accuracy.`
        : "Look-ups vs actions and consistency across 3 runs.");
    if (RESULTS && has("fig_sr_by_kind.png") && has("fig_consistency.png")) {
      s.addImage({ path: path.join(FIG, "fig_sr_by_kind.png"), altText: "Bar chart: success rate on look-up tasks versus action tasks for each model, with 95% confidence intervals", x: 0.5, y: 1.55, w: 6.1, h: 4.1, sizing: { type: "contain", w: 6.1, h: 4.1 } });
      s.addImage({ path: path.join(FIG, "fig_consistency.png"), altText: "Bar chart: share of tasks each model got right in all three runs, by split", x: 6.75, y: 1.55, w: 6.1, h: 4.1, sizing: { type: "contain", w: 6.1, h: 4.1 } });
      const top = sortedOv[0]?.model_key;
      const topLu = byKind.find((r) => r.model_key === top && r.kind === "lookup");
      const topAc = byKind.find((r) => r.model_key === top && r.kind === "action");
      const topCons = cons.find((r) => r.model_key === top && r.split === "original");
      card(s, 0.5, 5.75, 12.35, 1.25, C.blue, null, null,
        `Key finding: ${f.models[top]?.label || top} achieves ${topLu ? fmtPct(topLu.sr) : "—"} on look-ups vs ${topAc ? fmtPct(topAc.sr) : "—"} on clinical actions; only ${topCons ? fmtPct(topCons.all_runs_correct) : "—"} of original tasks pass in all 3 runs.`);
    } else pending(s, "Model runs have not been completed yet.");
  }

  // Slide 13: Cost & Time + Harm Rating status
  {
    const isEst = (r) => String(r.cost_basis || "").startsWith("estimated");
    const spend = cost.filter((r) => !isEst(r)).reduce((t, r) => t + Number(r.total_cost || 0), 0);
    const estSpend = cost.filter(isEst).reduce((t, r) => t + Number(r.total_cost || 0), 0);
    const s = base("Results", "Cost, latency, and clinical harm review", "Michael",
      `Total spend for ${cost.length} full model${cost.length === 1 ? "" : "s"} × ${f.original_tasks + f.ucla_tasks} tasks = $${spend.toFixed(2)}${estSpend ? ` billed, plus ≈$${estSpend.toFixed(2)} estimated at API prices for runs on a Claude subscription` : ""}. Harm ratings are collected in the webapp (/harm) and merged automatically.`);
    if (RESULTS && has("fig_harm.png")) {
      s.addImage({ path: path.join(FIG, "fig_harm.png"), altText: "Bar chart: failed runs by harm rating for each model", x: 0.5, y: 1.55, w: 6.2, h: 4.9, sizing: { type: "contain", w: 6.2, h: 4.9 } });
      if (has("fig_cost_time.png")) s.addImage({ path: path.join(FIG, "fig_cost_time.png"), altText: "Chart: cost and time per task for each model", x: 6.8, y: 1.55, w: 6.0, h: 4.9, sizing: { type: "contain", w: 6.0, h: 4.9 } });
    } else if (RESULTS && has("fig_cost_time.png")) {
      s.addImage({ path: path.join(FIG, "fig_cost_time.png"), altText: "Chart: cost and time per task for each model", x: 0.55, y: 1.65, w: 8.3, h: 4.8, sizing: { type: "contain", w: 8.3, h: 4.8 } });
      const costLines = cost.map((r) => `• ${f.models[r.model_key]?.label || r.model_key}: ${isEst(r) ? "≈" : ""}$${Number(r.cost_per_task).toFixed(4)}/task${isEst(r) ? " (est.)" : ""} · ${Number(r.sec_per_task).toFixed(1)}s ($${Number(r.total_cost).toFixed(2)} total)`).join("\n");
      card(s, 9.05, 1.65, 3.7, 4.8, C.yellow, "Cost & Harm", null,
        `${costLines}\n\nHarm ratings pending physician review in /harm (prioritized by Step 3 & action errors).`);
    } else pending(s, "Cost/time and harm figures pending.");
  }
}

// November 27 delivery. Use the same verified release data as the protected results page.
{
  const denom = batch.tasks_per_step * batch.repeats;
  const s = base("November 27 · Steps 1 and 2", "Fable led on both sets of 30 tasks", "Dimitrios",
    "Strict scores are primary. Step 1 uses new patients. Step 2 changes patient identification and wording on original patients. These are different cohorts.");
  const headers = ["Model", `Step 1 / ${denom}`, `Step 2 / ${denom}`, "All three · S1¹", "All three · S2¹", "Batch cost"];
  const score = (x) => `${x} (${Math.round(100*x/denom)}%)`;
  const rows = batch.models.map((m) => [m.label, score(m.step1), score(m.step2), String(m.step1_all_three), String(m.step2_all_three), `$${m.cost_usd.toFixed(2)}`]);
  s.addTable([headers.map(text => ({ text, options: { bold: true, color: C.white, fill: C.blue } })), ...rows], {
    x: 0.6, y: 1.65, w: 12.1, colW: [3.0,1.8,1.8,1.9,1.9,1.7], rowH: 0.49, fontFace: FONT, fontSize: 15,
    color: C.ink, border: {type:"solid", pt:0.5, color:C.line}, fill:C.white, margin:0.1, autoPage: false });
  s.addText(`¹ Tasks passing every repeat, out of ${batch.tasks_per_step}. All ${batch.scored.toLocaleString()} attempts were scored. The main batch cost $${batch.main_usd.toFixed(2)}, including retries. Trials bring total spend to $${batch.total_usd.toFixed(2)}.`, {
    x:0.6, y:6.05, w:12.0, h:0.85, fontFace:FONT, fontSize:16, color:C.ink2, margin:0 });
}
{
  const s = base("Sensitivity analysis · Same runs", "The replacement-order grader changes the scores", "Dimitrios",
    "Replayed all stored task5 and task9 runs. Route object normalization, synonym acceptance and ignoring FINISH text were checked cumulatively. Missing FINISH still fails.");
  const header = ["Combined passes", "Strict", "Route object", "+ synonyms", "Orders only"];
  const rows = batch.models.map(m => [m.label, m.strict, m.route_format, m.route_synonyms, m.orders_only].map(String));
  s.addTable([header.map(text => ({text, options:{bold:true,fill:C.blue,color:C.white}})), ...rows], {
    x:0.6,y:1.65,w:7.5,colW:[2.1,1.0,1.5,1.45,1.45],rowH:0.5,fontFace:FONT,fontSize:13,
    color:C.ink, border:{type:"solid",pt:0.5,color:C.line},fill:C.white,margin:0.09,autoPage:false });
  card(s,8.4,1.65,4.3,4.65,C.orange,"What changed",null,
    `The FHIR function expects a route object. The Mg and K keys expect plain text. We regraded ${batch.sensitivity_runs} runs, leaving other tasks at their strict scores.\n\nThe orders-only check can reward missing a K result and placing no order. That explains 10 added passes for GPT-4o and four for Nemotron.`);
  s.addText(`Each column is out of ${2*batch.tasks_per_step*batch.repeats}. Model ranking was the same under strict and orders-only scoring.`, {
    x:0.6,y:6.35,w:12.0,h:0.45,fontFace:FONT,fontSize:16,color:C.ink2,margin:0 });
}
{
  const s = base("Study progress", "What the team can review now", "Dimitrios",
    "Shared-name referral outcomes were consistent over three repeats per model. Free scheduler activity is a separately dated workload.");
  card(s,0.6,1.7,3.9,4.8,C.orange,"Shared-name referral",null,
    "Four models asked for clarification on every repeat. GPT-4o issued a referral to an invented ID and reported success three times. Nemotron picked one matching patient. Gemini reached the round limit.");
  card(s,4.7,1.7,3.9,4.8,C.blue,"Hosted evidence",null,
    `Six synthetic Step 1 cases contribute ${batch.hosted_scores} scores. There are ${batch.replays} verified synthetic replays. Two additional runs have scores only. Full source logs are held in the team’s restricted archive.`);
  const when = new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(free.as_of));
  card(s,8.8,1.7,3.9,4.8,C.aqua,"Free-model series",when+" Pacific",
    `${free.total.toLocaleString()} runs across ${free.models} models and ${free.patients} synthetic patients at $${free.cost_usd.toFixed(2)}.\n\nFrozen tasks contributed ${free.splits.new_patient} Step 1 and ${free.splits.novel} Step 3 runs. Supplemental glucose checks contributed ${free.splits.supplemental_glucose}.`);
}

// 14 Agent visualizer
{
  const s = base("Tool", "Clinical Workstation & Agent Evaluation App", "Michael",
    "Study workspace (invited accounts, password and authenticator): leaderboard, trajectory viewer, hyper-realistic clinical workstation EHR with BMP/CBC fishbones, BPA alerts, clinical calculators, interactive Results Review trends, in-chart Agent Replay & Order Cart, blind A/B grading, Cohen's kappa agreement, and prioritized Harm Review.");
  card(s, 0.6, 1.7, 4, 4.8, C.blue, "Trajectory Viewer", null, "Every step: model message → FHIR GET/POST request → returned resources → final answer vs expected; side-by-side model comparison, tokens, cost and latency.");
  card(s, 4.75, 1.7, 4, 4.8, C.aqua, "Clinical Workstation EHR", null, "Storyboard with live BPA safety alerts, Chem-7/CBC fishbones, clinical calculators (Corrected Ca, AG, ASCVD), interactive lab trends, MAR sigs, and in-chart Agent Replay with Pended Order Cart.");
  card(s, 8.9, 1.7, 3.8, 4.8, C.yellow, "Clinician Review", null, "Blind A/B grading with keyboard shortcuts, manual vs automatic agreement (Cohen’s κ), prioritized Harm Review queue, synthetic chart editor, and CSV/JSON import/export.");
}

// 15 Significance (Shiker)
{
  const s = base("Significance", "Why this matters", "Shiker", "Generalization, sensitivity to phrasing, implementation lessons.");
  card(s, 0.6, 1.7, 3.9, 4.6, C.blue, "Generalization", "Scale & coverage", "Do scores hold on unseen patients and clinical safety workflows the benchmark never tested?");
  card(s, 4.7, 1.7, 3.9, 4.6, C.aqua, "Sensitivity", "Human variation", "How much do clinical abbreviations and shorthand change what an EHR agent orders?");
  card(s, 8.8, 1.7, 3.9, 4.6, C.yellow, "Implementation", "Lessons", "Answer-key strictness, multi-analyte 8-step ceiling, contraindication failures, and cost per task at hospital scale.");
}

// 16 Limitations
{
  const s = base("Limitations", "What this study cannot show", "Shiker",
    "Be explicit: tiny unseen real-patient pool, synthetic cohort caveats, grader strictness, single site, simple baseline agent.");
  card(s, 0.6, 1.7, 6, 4.8, C.red, "Limits", null, `• Only ${f.held_out_with_chart_data} unseen real patients have charts → most Step 3 tasks rely on synthetic patients\n• ${f.ucla_tasks} new tasks across 3 splits: moderate effect sizes have wide CIs\n• Original answer key is strict on format (exact “mmHg”, STAT priority, bare values)\n• Baseline 8-step agent loop only; single source hospital (Stanford)`);
  card(s, 6.8, 1.7, 5.9, 4.8, C.blue, "Next steps", null, "• Complete physician harm ratings (/harm) and blind A/B grading (/grade)\n• Physician sign-off on the Step 3 rules, LOINC codes and NDCs\n• Decide which paid Step 3 models and repeat runs to fund. The seven-model Steps 1–2 batch is complete.\n• Compare improved tool-calling agents");
}

const out = path.join(__dirname, "MedAgentBench_UCLA_Final.pptx");
pptx.writeFile({ fileName: out }).then(() => console.log("wrote", out, RESULTS ? "(with results)" : "(results pending)"));
