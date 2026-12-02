export const paperFigures = [
  { id: "design", section: "Methods", title: "Study design and answer-key validation", alt: "Four task sets with 300, 30, 30 and 65 cases. The grader was checked with reference answers and deliberate errors.",
    detail: "Cases, charts and repeated attempts are different units. The four cohorts share one FHIR R4 environment and an eight-round limit per attempt.",
    links: [["Browse the reworded requests", "/tasks?step=step2"], ["Browse the new tasks", "/tasks?step=step3"]] },
  { id: "format", section: "Methods", title: "Answer format and the glucose score", alt: "Sol and Astra each got zero strict passes on 90 original glucose attempts despite retrieving the correct value every time. A six-chart follow-up compared original and clarified wording.",
    detail: "The two panels use different cases. Only the six-chart follow-up varies the prompt on the same charts. This sensitivity analysis leaves the published strict scores intact.",
    links: [["Inspect the format comparison", "/results#answer-format"]] },
  { id: "performance", section: "Results", title: "Overall performance, lookups and actions", alt: "Overall strict accuracy with 95% task-level intervals and pass rates for four cohorts, lookups and actions across ten complete configurations.",
    detail: "The intervals keep each case’s three attempts together. The lookup and action columns partition the same runs by the kind of work requested.",
    links: [["Inspect benchmark scores", "/results#benchmark"]] },
  { id: "consistency", section: "Results", title: "Consistency across three attempts", alt: "Stacked bars distinguish cases that always passed, sometimes passed, or always failed, on the whole benchmark and on Step 3.",
    detail: "Every case contributes once to each applicable panel. The CSV also separates cases with one pass from cases with two.",
    links: [["Inspect the Step 3 runs", "/results#step3"]] },
  { id: "shared-name", section: "Sample tasks", title: "Ambiguous patient name", alt: "On the shared-name referral four models asked which patient, two submitted a referral and one reached the round limit.",
    detail: "Dimitrios’s November 27 batch repeated one referral request three times per model. The correct next step was to clarify the patient’s identity.",
    links: [["Inspect the Step 2 task", "/tasks/task25_r22"], ["See the seven-model comparison", "/results#shared-name"]] },
  { id: "cases", section: "Sample tasks", title: "Pregnancy, ASCVD risk and medication contraindications", alt: "Case-level heatmap of strict passes and attempts grouped by the pregnancy anemia cutoff, complete and incomplete ASCVD inputs, and contraindicated and indicated medications.",
    detail: "The pregnancy example tests the anemia cutoff. The ASCVD and medication examples separate cases with different expected actions. Each cell gives passes and attempts.",
    links: [["Pregnancy anemia case", "/tasks/task17_v08"], ["ASCVD cases", "/tasks?step=step3&type=task16"], ["Medication cases", "/tasks?step=step3&type=task26"]] },
  { id: "efficiency", section: "Trade-offs", title: "Cost and time", alt: "Mean agent-loop time per attempt and total cost for 1,275 attempts per configuration, with billed usage and estimated API equivalents distinguished.",
    detail: "Loop time measures the simulated task. Billed OpenRouter charges and subscription API-equivalent estimates use different cost bases. The study did not measure electricity use or carbon emissions.",
    links: [["Inspect the matched effort comparison", "/results#neon-effort"]] },
  { id: "harm", section: "Trade-offs", title: "Potential harm in reviewed runs", alt: "A dated count of selected reviewer ratings grouped into harmless, needs correction and potentially harmful.",
    detail: "The figure freezes the latest assessment from each reviewer on each reviewed run at the time of export. The live harm page lets you inspect the underlying reviews as grading continues.",
    links: [["Open live harm reviews", "/harm#summary"]] },
  { id: "step3", section: "Supplement", title: "All 13 Step 3 clinical questions", alt: "Strict passes and scored attempts for each of 13 questions and every configuration with Step 3 data, with per-question, per-configuration and grand totals.",
    detail: "The matrix includes partial coverage. Pooled rates give every scored attempt equal weight. The interactive table links each score to its contributing runs.",
    links: [["Open the interactive table", "/results#step3"]] },
] as const;

export function figureUrl(id: string, extension: string) {
  return `/api/figures/${id}.${extension}`;
}
