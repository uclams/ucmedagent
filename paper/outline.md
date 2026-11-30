# Final report scaffold — headings, facts and pointers only

> Course policy (BE M227 syllabus): LLMs may not be used to write the final report. This file holds **only** structure,
> facts, and pointers to generated figures and tables. All prose is written by the team.
> Numbers are pulled from `paper/methods_facts.md`, `outputs/metrics/tables.md` and `outputs/metrics/robustness.json`:
> cite those, don't retype. Background facts with page and section references: `paper/sources_facts.md`.

## 1. Introduction  (owner: ___)
- EHR-embedded AI already in use (Epic Art: Ask Art, summaries, AI charting) → deck slide 2
- MedAgentBench (Jiang et al., arXiv:2501.14654v2; NEJM AI 2025 version to verify): virtual FHIR EHR, 300 tasks in 10 categories, 100 Stanford-derived patients, 12 LLMs in Table 3; best published 69.67% → sources_facts §A
- Follow-up: Chen et al. (PSB 2026) redesigned the agent (plan-first prompt, structured tools, calculator, memory): 91.0% without memory and 98.0% with memory on GPT-4.1; 88.67% on 300 new tasks → sources_facts §B. These are a different agent and base model, so not comparable with our protocol.
- Both papers name reliability as the open problem: MedAgentBench lists repeat-run reliability of action tasks as future work (§3); PSB v2 says clinical use needs more than 95% accuracy (p. 360).
- Gap: a public score on one fixed task set; unknown generalization to new patients, phrasing sensitivity, repeat-run consistency, harm and cost
- Research questions: (1) can agents do the tasks, (2) do scores hold on new tasks, (3) how bad are the misses, (4) are scores stable across repeated runs

## 2. Methods  (owner: Michael)
### 2.1 Environment and protocol
- FHIR image, upstream commit (9926011…), task clock, eight-round limit, nine functions → `paper/methods_facts.md`
- Agent loop ported from the upstream file: the prompt and function list are read from it at run time → sources_facts §A
- Protocol differences to state in the paper:
  - (a) Temperature 0 only for GPT-4o, Llama 3.3, Gemma 4 and Nemotron (`ucla/models.json`); provider default for Claude and other models. The original paper set 0 for all models except o3-mini (§2.4.2).
  - (b) Claude Code runs: the Claude CLI on a subscription, no tools or memory (`ClaudeCodeClient`). Effort was high for Opus and Haiku and medium for Fable, so state the level with each score.
  - (c) Step 3 tasks are scored by UCLA graders that accept one nested answer list. The Stanford graders for the original 300 are unchanged.
  - (d) Access path: OpenRouter API for most models (billed); Claude Code for three Claude runs and the Codex CLI for GPT-6.2 Astra and Sol (subscriptions; estimated cost); no local-model runs yet. The Codex runs are stored in `outputs/raw/` with their own method files, and Codex adds about 9,247 input tokens of its own context per turn (`findings.md` there).
- Fidelity check against the upstream harness: not run as of Nov 29 (result: ___, or state as not done)
### 2.2 Patients
- 695 patients on the Stanford server; 100 with chart data; 98 used by the original tasks; 2 unseen with chart data → `paper/methods_facts.md`
- Synthetic charts: 98 fictional patients (S9000001–S9000098), used by the 65 Step 3 tasks and 6 Step 1 tasks. The other tasks use Stanford charts, which stay on UCLA machines.
- Figure: `fig_original_case_mix` (what the original tasks actually test)
### 2.3 Task sets
- Original 300: as published (10 categories × 30).
- Step 1, new patients: 30 tasks (24 Stanford patients, 6 synthetic).
- Step 2, reworded: 30 tasks on the same original patients; only the wording changes (team phrasing, clinician shorthand, no MRN).
- Step 3, new tasks: 65 tasks over the team's 12-item list, with roles core (12), control (15), case (36) and extra (2) → `ucla/tasks/CHANGELOG.md`. Examples: a contraindicated order (task26), weight given without a unit (task23), two lab results (task12).
- Grader validation: each task's gold run must pass and deliberately wrong runs must fail (UCLA tasks 125/125; reference runs 425/425) → `paper/methods_facts.md`
### 2.4 Models and runs
- Table of models, IDs and parameters → `paper/methods_facts.md` (`models`)
- Three runs per task. Models that did not cover every task are kept out of the cross-model tables → `outputs/metrics/coverage.csv`
- Coverage as of Nov 29: seven models have three runs of every task (Fable 5.2, Opus 5.5 and Haiku 5.5 through Claude Code; GPT-6.2 Astra and GPT-6.2 Sol through the Codex CLI at medium effort; Llama 3.3 70B and Gemma 4 26B through OpenRouter). Gemini 4 Neon through the Antigravity CLI is partial (see the scored count against the 1,095 planned runs in the generated Neon comparison). Haiku 5.5 on OpenRouter has one Step 3 run; the seven-model November 27 OpenRouter batch covers Steps 1–2 → `paper/results_facts.md` Tables A–C
### 2.5 Measures and statistics
- Success rate: pass@1 per run, pooled over runs; look-ups vs actions in `sr_by_kind.csv`
- Paper Table B and the site's Step 3 intervals resample tasks with their three repetitions together. The run-level Wilson intervals remain in `sr_by_split.csv`. For Llama on the original 300 the two intervals are 44.1–55.0% and 46.4–52.9%, respectively. The team can confirm which to use in the manuscript.
- Split differences vs original: Newcombe hybrid score on run-level proportions (`split_diff.csv`); the same caveat applies.
- Consistency: correct in all three runs (`consistency.csv`)
- Harm-weighted error: physician ratings; weights harmless 0, needs correction 0.5, potentially harmful 1 (a team choice; say so)
- Recorded OpenRouter charges, estimated API prices for subscription runs, and mean agent-loop time per task.
### 2.6 Reproduction check (new)
- Llama 3.3 70B, original 300: ours 49.7% (447/900 runs; task-level 95% interval 44.1–55.0%); published 46.33% (Table 3, one attempt per task; Wilson interval 40.8–52.0%). The intervals overlap; difference +3.3 points (ours higher) → `robustness.json` `reproduction`
- Not reproduced: GPT-4o (not run on the original 300; full run not approved)
- Published Llama run was served through Together AI (§2.4.2); ours through OpenRouter. Hosts and weights may differ.
### 2.7 Server paging check (new)
- The benchmark server returns 20 results per page. The upstream answer key's own queries use up to 5,000 results (`sources_facts.md` §C.8; grader code not reproduced here).
- Paged runs and outcomes by configuration: `robustness.json` `paging` (complete original 300 cohorts)
- Open question for the team: whether to rerun the paged tasks with a page size of 5,000, as a controlled test (see Limitations)

## 3. Results  (owner: ___)
- **All results tables, generated:** `paper/results_facts.md` (Tables A–F; task-level intervals). Regenerate with `scripts/paper_results.py`.
- Headline (Table B, all 425 tasks × 3): Fable 5.2 92.9%, Opus 5.5 90.1%, Haiku 5.5 65.3% (all three through Claude Code); Llama 3.3 70B 47.5%, Gemma 4 26B 39.6% (OpenRouter). Step 3 is the lowest set for the two strongest models (78.5% and 76.9%).
- Codex runs (Table B, all 425 tasks × 3, medium effort): GPT-6.2 Sol 67.5%, GPT-6.2 Astra 66.2%. Both score 0/90 on the original latest-glucose task because of the answer format (the value is right in 90/90), and Step 3 is their highest set (73.8% and 76.4%), the reverse of Fable and Opus.
- Access path: on Steps 1–2, Opus and Fable scored higher through Claude Code than through the API (Tables B and C). Do not mix paths in one comparison.
- Table 1: `sr_overall.csv` · Figure: `fig_sr_overall` (run-level intervals; see 2.5)
- Table 2: `sr_by_split.csv` + `split_diff.csv` · Figure: `fig_sr_by_split`
- Look-ups vs actions: `sr_by_kind.csv` · `fig_sr_by_kind`
- Consistency across three runs: `consistency.csv` · `fig_consistency`
- Human review coverage, binary agreement and partial verdicts: `paper/results_facts.md`, “Weight recording and clinician review”. A model-wide harm rate requires a defined sampling scheme.
- Cost and time: `cost_time.csv` · `fig_cost_time` (estimated costs are labelled)
- Reproduction check: `robustness.json` `reproduction` (a table, not a figure)
- Paging: `robustness.json` `paging` (a table). Report the within-task evidence with it: some configurations have few tasks with both paged and unpaged runs.
- Failure modes: `status.csv` (invalid actions, round limit) and 2–3 trajectory examples from the webapp

## 4. Discussion  (owner: ___)
- Relation to MedAgentBench (§A) and PSB v2 (§B): different questions. PSB changed the agent and kept the benchmark; we kept the original protocol and changed the patients and tasks. Both papers and our grading report strictness in format matching (PSB p. 365; our nested-list finding).
- Generalization to new patients and new phrasing (Steps 1–3), read with task-level intervals
- Reliability: consistency across three runs, the repeat-run question MedAgentBench lists as future work (§3)
- Paging and the answer key's query size: what the agent can see versus what the key uses (2.7)
- Implementation: cost per task at hospital scale; the access path matters (subscription versus API)
- Grader artifacts found during validation: exact-match formats (mmHg), STAT priority, any "POST" text counted as an order (counts in `paper/methods_facts.md`)

## 5. Limitations  (owner: ___)
- Two unseen real patients have charts. The new splits are small (30 tasks each; 65 for Step 3), and the Step 3 patients are synthetic.
- Synthetic charts for the new tasks: physician sign-off of rules, LOINC codes and NDCs is pending.
- Paging: the agent sees 20 results per page, and page-following differs by model (Opus followed 185 next-page links, Haiku 316 on the Claude plan and 216 on OpenRouter; Llama and Gemma followed none). Paged runs fail more often for every model, but within-task evidence is thin, so the cause is not isolated.
- Temperature is not controlled for Claude and other models. The Claude Code runs use a different harness path.
- Repeated runs share a task. The run-level intervals in the supporting figures do not account for that dependence (2.5).
- Format sensitivity of the grader (PSB p. 365). Nested-list tolerance exists only in the UCLA graders.
- The published Llama score came from a different host (Together AI) with possibly different weights.
- Single-site benchmark. The full comparison used the baseline agent. The [separate memory experiment](../outputs/metrics/memory_study.md) evaluated two configurations on held-out UCLA patients with fixed lesson banks.

## 6. Conclusion  (owner: ___)

## References → `paper/references.bib`
- Keys: `jiang2025medagentbench` (NEJM AI; verify title, DOI and pages), `jiang2025medagentbench_arxiv` (arXiv v2), `chen2026medagentbenchv2` (PSB 2026), `liu2023agentbench`, `newcombe1998interval`, `wilson1927probable`, `efron1993bootstrap`, `kdigo2012aki` (the creatinine-change rule in task12)
