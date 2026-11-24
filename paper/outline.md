# Final report scaffold — headings, facts and pointers only

> Course policy (BE M227 syllabus): LLMs may not be used to write the final report. This file holds
> **only** structure, facts, and pointers to generated figures/tables. All prose is written by the team.
> Every number below is pulled from `paper/methods_facts.md` / `outputs/metrics/tables.md` — cite those, don't retype.

## 1. Introduction  (owner: ___)
- EHR-embedded AI already in use (Epic Art: Ask Art, summaries, AI charting)
- MedAgentBench (Jiang et al., NEJM AI 2025): virtual FHIR EHR, 300 tasks, 10 types, best published 69.7%
- Gap: public score on a fixed public task set; unknown generalization, phrasing sensitivity, harm, cost
- Research questions: (1) can agents do it, (2) do scores hold on new tasks, (3) how bad are misses

## 2. Methods  (owner: Michael)
### 2.1 Environment
- FHIR image, upstream commit, clock, max rounds → methods_facts.md
- Agent loop ported verbatim (prompt extracted from upstream file at run time); OpenRouter for all models
- Fidelity check vs upstream harness (result: ___)
### 2.2 Patients
- 695 on server / 100 with chart data / 98 used / 2 unseen with data → methods_facts.md
- Figure: fig_original_case_mix (what the 300 tasks actually test)
### 2.3 New task sets
- New patients (n=20): split design (types 1,2,3,8 demographics-only; types 4–10 on the 2 data-rich patients)
- Reworded (n=10): abbreviation-heavy, context unchanged, paired with original patients; physician equivalence sign-off
- Novel (n=10): physician-specified; examples task11 (pregnancy test, sex check), task12 (creatinine across encounters)
- Grader validation: gold run must pass, perturbations must fail (results: methods_facts.md)
### 2.4 Models and runs
- Table: models (OpenRouter IDs, params) → methods_facts.md `models`
- 3 runs per task; temperature 0 where supported
### 2.5 Measures and statistics
- Success rate (Wilson 95% CI); look-up vs action
- Split difference vs original (Newcombe hybrid score CI)
- Consistency: correct in all 3 runs
- Harm-weighted error: physician ratings; weights harmless 0 / needs correction 0.5 / potentially harmful 1 (state as team choice)
- Cost (USD from OpenRouter usage) and wall-clock time per task

## 3. Results  (owner: ___)
- Table 1: sr_overall.csv  ·  Figure: fig_sr_overall
- Table 2: sr_by_split.csv + split_diff.csv  ·  Figure: fig_sr_by_split
- Look-up vs action: sr_by_kind.csv  ·  fig_sr_by_kind
- Consistency: consistency.csv  ·  fig_consistency
- Harm: harm.csv  ·  fig_harm
- Cost/time: cost_time.csv  ·  fig_cost_time
- Failure modes: status.csv (invalid action, step limit) + 2–3 trajectory examples from the webapp

## 4. Discussion  (owner: ___)
- Points to address: generalization; phrasing sensitivity; grader strictness artifacts (mmHg exact match, STAT priority, any "POST" text counts as an order); thin "order needed" coverage in originals (K 1/30, Mg 2/30, A1c 4/30)
- Implementation: cost per task at hospital scale

## 5. Limitations  (owner: ___)
- 2 unseen patients with charts; small n for new splits; single site; baseline agent only; strict grader

## 6. Conclusion  (owner: ___)

## References → references.bib
