# Sources for the background and positioning sections

> Facts only, each with a section or page reference, checked against the two PDFs (kept in `outputs/papers/`, which is
> not committed). Quotations are short; paraphrases are marked. Nothing here is report prose.
> Course policy: the report is written by the team. Use these facts and the references; do not paste them as prose.

## A. MedAgentBench — Jiang, Black, Geng, Park, Zou, Ng, Chen (arXiv:2501.14654v2, 2025)

Authors and status: Stanford University; preprint, "under review" (title page). The NEJM AI version (2025) is cited by
the team; its title, DOI and pages were **not** checked against the journal (see section C).

Benchmark (abstract; §1; §2.1)
- 300 patient-specific tasks from 10 categories, written by human physicians (abstract). Two internal medicine
  physicians (KB, JHC) submitted the tasks (§2.1).
- Task types include patient communication, information retrieval, recording data, test ordering, documentation,
  referral ordering, medication ordering, and data aggregation and analysis (§2.1).
- Table 1 groups the 10 categories into seven broad categories.
- Half of the tasks (150) use GET only ("query"); half need POST, often after GETs ("action") (§2.5.1).

Patients and environment (§2.2–2.4; Table 2)
- Profiles from the STARR data warehouse, de-identified and date-jittered, last five years (§2.2).
- 100 patients sampled from a cohort with an inpatient sodium test on the morning of 13 Nov 2023 (§2.2.1).
- Table 2: 100 individuals, 785,207 records (563,426 observations; 124,969 procedures; 74,821 conditions;
  21,991 medication requests), 47% female, age 58.15 ± 19.82. (The abstract says "over 700,000 data elements".)
- Fake MRNs: seven digits with an "S" prefix; names from a fake-data library (§2.2.2).
- HAPI FHIR JPA with persistent H2; Docker image `jyxsu6/medagentbench`; about 90 seconds to start (§2.3–2.4).
- "should not be directly used in a production setting" (§2.3).

Evaluation (§2.4)
- Metric: success rate at pass@1 (§2.4.1). Query tasks: answer compared with a reference. Action tasks: rule-based
  checks of POST payloads (§2.4.1). Failure: invalid action or exceeding the round limit (§2.4.1).
- Temperature zero for all models except o3-mini (§2.4.2).
- Llama 3.3 was served through the Together AI serverless API (§2.4.2).
- Nine FHIR functions; each round is GET, POST or FINISH; limit of 8 rounds; the raw GET response goes back to the
  agent; a POST is checked for valid JSON; the conversation is saved at FINISH (§2.4.3).
- Prompt in Appendix A.2 (uses `{api_base}`, `{functions}`, `{context}`, `{question}`).

Results
- Table 3 (overall, query and action success): Claude 3.5 Sonnet v2 69.67% (85.33 / 54.00); GPT-4o 64.00% (72.00 /
  56.00); DeepSeek-V3 62.67%; Gemini 1.5 Pro 62.00%; GPT-4o-mini 56.33%; o3-mini 51.67%; Qwen2.5 72B 51.33%;
  Llama 3.3 70B 46.33% (50.00 / 42.67); Gemini 2.0 Flash 38.33%; Gemma2 27B 19.33% (38.67 / 0.00); Gemini 2.0 Pro
  18.00%; Mistral v0.3 7B 4.00%.
- Table 4 (Appendix A.3), difficulty by steps: Claude 3.5 Sonnet v2 easy 100.00 / medium 81.67 / hard 23.33; Llama 3.3
  70B 56.67 / 38.33 / 46.67; Gemma2 27B 33.33 / 23.33 / 0.00.
- Common errors (§2.5.2): Gemini 2.0 Flash gave invalid actions in 54% of cases; full-sentence answers where a bare
  value was expected (for example `["value": 5.4]` instead of `[5.4]`).

Limitations and future work (§3)
- Patients come from Stanford Hospital records and are not representative; no full coverage of clinical tasks; focus
  on medical-record contexts; no multi-team coordination.
- Named as future work: "the reliability of LLMs in producing the same results with repetition of action-based tasks"
  (§3). Also: advanced techniques such as many-shot in-context learning and meta prompting (§3).
- Simple baseline agent (§3).

## B. MedAgentBench v2 — Chen, Postelnik, Black, Jiang, Chen (Pacific Symposium on Biocomputing 2026, pp. 354–371)

Authors: Eric Chen (MIT), Sam Postelnik (Binghamton University), Kameron Black, Yixing Jiang, Jonathan H. Chen
(Stanford). © 2025 The Authors; World Scientific; CC BY-NC 4.0. Code: github.com/ericoericochen/medagentbenchv2 (p. 366).

Design (abstract; pp. 354–358)
- Base model GPT-4.1 (p. 354).
- Plan-first system prompt: paraphrase the instruction, identify conditional logic, validate preconditions (pp. 355;
  full text pp. 367–368, Appendix A.1).
- Few-shot examples of correct and incorrect answer formats (p. 355; A.1 at pp. 367–368).
- Structured FHIR tools (for example fhir patient search, fhir observation search, fhir service request create)
  instead of raw HTTP (p. 356); calculator tool evaluating Python expressions (p. 356); finish tool that enforces
  types (p. 356).
- Search cap: GET results capped at 200 items during agent runs; the evaluation functions use GET counts up to 5,000
  (pp. 356–357). The authors say some errors may come from this cap, not from reasoning.

Memory (pp. 357–360; A.2 at p. 369)
- Memory entries from failed tasks are appended to the system prompt. Training set: five failed tasks per category;
  the rest are held out (pp. 357–358).

Results
- Redesigned agent: 91.0% without memory (abstract; p. 359); 98.0% with memory (abstract; p. 360).
- Tasks needing three or more tool calls (Tasks 5, 6, 9, 10): 96.67% with memory (p. 360).
- Authors' bar: "agents must operate with greater than 95% accuracy to ensure patient safety" (p. 360).
- 300 new tasks: 10 new task types × 30 variations (p. 359), drafted by o3 from two patients' EHR records, rated by a
  physician, and scored by a co-author who had not seen the tasks (p. 359). Overall success on the new set: 88.67%
  (266/300) (p. 362).

Error analysis and limitations (pp. 363–365)
- Duplicate heparin orders not recognized as a discontinuation case (Task 2); a free-text medication missed (Task 7);
  a "-1" versus "(-1, -1)" format mismatch (Task 3) (pp. 363–364).
- "Rigid format matching ... was also observed in the original MedAgentBench evaluation approach" (p. 365).
- Ambiguous instructions drive many failures (p. 365).

Cost and time (Table A2, p. 371; GPT-4.1; 10 tasks; OpenAI list prices)
- Tokens per task 6,291–32,415; tool calls 2–3; latency 7.8–20.6 s; cost $0.0141–$0.0667 per task.

## C. Discrepancies and cautions

1. MedAgentBench says 12 models in §1 and 11 in §2.5; Table 3 has 12 rows. Cite Table 3 and avoid either count.
2. The PSB paper cites "Table 4" of the original for the best reported success rates. In arXiv v2, the overall table is
   Table 3 (Table 4 is difficulty). Check the NEJM AI numbering before quoting either.
3. The bibliography entry `jiang2025medagentbench` (NEJM AI) gives the title "A Virtual EHR Environment …". The arXiv
   title is "A Realistic Virtual EHR Environment …". Verify the NEJM AI title, DOI and pages on the journal page.
4. The deck's results figure says "published score (NEJM AI 2025)". The numbers in `models.json` (for example Llama
   0.4633) match arXiv v2 Table 3. Confirm they also match the NEJM AI table before keeping the label.
5. "MedAgentBench v2" (Chen et al.) is a different study. Our task set is the "UCLA extension (425 tasks)". Do not write
   "v2" for our set.
6. The PSB 91.0% and 98.0% use GPT-4.1 and a redesigned agent. They are not comparable with our runs (original prompt,
   functions and round limit).
7. Our protocol differs from the paper for Claude and other non-GPT-4o/Llama/Gemma/Nemotron models: no temperature is
   set (the paper used zero for all but o3-mini). State this in the methods.
8. Paging. The benchmark server returns 20 results per page (observed). The upstream answer key requests up to 5,000
   results (checked in the grader code, not reproduced here). PSB v2 reports the same mismatch in the agent (200-item
   cap versus 5,000-count evaluation). Our analysis is observational (see section D).

## D. Our measurements to cite (from `outputs/metrics/robustness.json` and `sr_task_ci.csv`)

Reproduction (Llama 3.3 70B, original 300)
- Ours: 447 of 900 runs (49.7%); task-level 95% interval 44.1–55.0% (4,000 bootstrap draws over tasks, seed 7).
- Published: 46.33% (Table 3), one attempt per task (pass@1), so n = 300 is assumed; Wilson interval 40.8–52.0%.
- The intervals overlap. Difference +3.3 points (ours higher).
- Run-level Wilson intervals (used in `sr_by_split.csv`) are 46.4–52.9%. They treat three runs of one task as three
  independent samples, so they are too narrow. Use the task-level interval in the text (decision needed; see outline).

Original 300, three runs per task (task-level 95% intervals in `sr_task_ci.csv`)
- Claude Opus 5.5 (Claude Code): 93.1% (838/900), 90.4–95.4%.
- Claude Haiku 5.5 (Claude Code): 66.1% (595/900), task-level 61.3–71.0%.
- Claude Haiku 5.5 (OpenRouter): 61.0% (549/900).
- Llama 3.3 70B (OpenRouter): 49.7% (447/900).
- Gemma 4 26B (OpenRouter): 41.7% (375/900).
- Claude Fable 5.2 (Claude Code, effort medium): 96.8% on the original 300; all splits in `results_facts.md` Table B.
- GPT-6.2 Sol (Codex, effort medium): 66.6% (599/900), 61.4–71.7%. GPT-6.2 Astra (Codex, effort medium): 64.6%
  (581/900), 59.3–69.7%. Source: `outputs/raw/*/cases.csv`; table in `results_facts.md` Table B.
- Both Codex models score 0/90 on the original latest-glucose task: the value matches in 90/90 answers, but the
  grader needs a list holding a bare number (`outputs/raw/*/findings.md`).
- Haiku (OpenRouter) has one Step 3 run per task. The generated Neon comparison in `results_facts.md` gives the current coverage of the 1,095 planned Antigravity repetitions.

Paging (original 300, latest non-error attempt per task and run; `robustness.json`)
- Opus (Claude Code): 139 of 900 runs were paged; success 91/139 (65%) when paged, 747/761 (98%) when not; 48 of its 62
  failures are in paged runs; 185 next-page requests.
- Fable (Claude Code): 156 of 900 runs were paged; success 134/156 (86%) when paged, 737/744 (99%) when not; 22 of its
  29 failures are in paged runs.
- Haiku (OpenRouter): 112 of 900 paged; 1/112 when paged, 548/788 (70%) when not; 216 next-page requests.
- Haiku (Claude Code, complete): 131 of 900 paged; 14/131 when paged (11%), 581/769 (76%) when not; 117 of its 305 failures are in paged runs; 316 next-page requests.
- Llama 3.3 70B: 9 of 900 paged; 0/9 when paged, 447/891 (50%) when not; no next-page requests.
- Gemma 4 26B: 101 of 900 paged; 26/101 when paged, 349/799 (44%) when not; no next-page requests.
- Within-task comparison (tasks with both kinds of run): Opus 3 tasks, 100% vs 100%; Haiku (Claude Code) 14 tasks, 75% vs
  86%; Llama 8 tasks, 0% vs 0%; Gemma 18 tasks, 39% vs 6% (the reverse direction). Conclusion: paging is associated with failure across models, but the
  within-task evidence is too thin to attribute it. A controlled run with a larger page size would settle it.
- "Paged" counts GET requests without `_count=1` whose response has a next-page link. A `_count=1` lookup is not
  counted as truncated.
