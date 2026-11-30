# Results facts for the report (generated)

> Generated 2026-11-29 by `scripts/paper_results.py` from `outputs/metrics/`. Tables and facts only;
> the team writes the prose. Intervals are 95%, from a bootstrap that resamples tasks (`sr_task_ci.csv`).
> The access paths and reasoning settings vary by row. Differences can reflect both the model and its harness.

## Table A. Models and access paths

| Model | Key | Access path | Tasks covered | Three runs of every task |
|---|---|---|---|---|
| Gemini 4 Neon (Antigravity, extra high) | `gemini-4-neon-xhigh-agy` | Antigravity subscription, effort xhigh | 96 of 425 | no |
| Claude Fable 5.2 (Claude Code) | `fable-5.2-cc` | Claude Code on a Claude plan, effort medium | 425 of 425 | yes |
| Claude Opus 5.5 (Claude Code) | `opus-5.5-cc` | Claude Code on a Claude plan, effort high | 425 of 425 | yes |
| Claude Fable 5.2 | `fable-5.2` | OpenRouter API, provider-default temperature | 60 of 425 | no |
| Claude Opus 5.5 | `opus-5.5` | OpenRouter API, provider-default temperature | 60 of 425 | no |
| GPT-6.2 Sol (Codex, medium) | `gpt-6.2-sol-medium-codex` | Codex subscription, effort medium | 425 of 425 | yes |
| GPT-6.2 Astra (Codex, medium) | `gpt-6.2-astra-medium-codex` | Codex subscription, effort medium | 425 of 425 | yes |
| Claude Haiku 5.5 (Claude Code) | `haiku-5.5-cc` | Claude Code on a Claude plan, effort high | 425 of 425 | yes |
| Gemini 4 Neon | `gemini-4-neon` | OpenRouter API, provider-default temperature | 60 of 425 | no |
| GPT-6.2 Astra | `gpt-6.2-astra` | OpenRouter API, provider-default temperature | 60 of 425 | no |
| GPT-4o | `gpt-4o` | OpenRouter API, temperature 0 | 60 of 425 | no |
| Claude Haiku 5.5 | `haiku-5.5` | OpenRouter API, provider-default temperature | 425 of 425 | no |
| GPT-6.2 Sol | `gpt-6.2-sol` | OpenRouter API, provider-default temperature | 60 of 425 | no |
| Llama 3.3 70B | `llama-3.3-70b` | OpenRouter API, temperature 0 | 425 of 425 | yes |
| Nemotron 3 Super | `nemotron-3-super` | OpenRouter API, temperature 0 | 125 of 425 | no |
| Gemma 4 26B | `gemma-4-26b` | OpenRouter API, temperature 0 | 425 of 425 | yes |

## Table B. Success rate, models with three runs of every task

| Model | Original 300 | Step 1 | Step 2 | Step 3 | All |
|---|---|---|---|---|---|
| Claude Fable 5.2 (Claude Code) | 96.8% (871/900; 95.0%–98.3%) | 91.1% (82/90; 80.0%–100.0%) | 87.8% (79/90; 76.7%–96.7%) | 78.5% (153/195; 67.7%–87.7%) | 92.9% (1185/1275; 90.6%–95.1%) |
| Claude Opus 5.5 (Claude Code) | 93.1% (838/900; 90.4%–95.6%) | 87.8% (79/90; 75.6%–96.7%) | 91.1% (82/90; 81.1%–98.9%) | 76.9% (150/195; 67.7%–86.2%) | 90.1% (1149/1275; 87.5%–92.5%) |
| GPT-6.2 Sol (Codex, medium) | 66.6% (599/900; 61.4%–71.7%) | 65.6% (59/90; 48.9%–81.1%) | 64.4% (58/90; 46.7%–81.1%) | 73.8% (144/195; 63.1%–84.6%) | 67.5% (860/1275; 63.0%–71.8%) |
| GPT-6.2 Astra (Codex, medium) | 64.6% (581/900; 59.3%–69.7%) | 61.1% (55/90; 43.3%–77.8%) | 65.6% (59/90; 47.8%–82.2%) | 76.4% (149/195; 66.2%–86.2%) | 66.2% (844/1275; 61.8%–70.6%) |
| Claude Haiku 5.5 (Claude Code) | 66.1% (595/900; 61.3%–71.0%) | 63.3% (57/90; 46.7%–78.9%) | 56.7% (51/90; 41.1%–72.2%) | 66.7% (130/195; 56.4%–76.9%) | 65.3% (833/1275; 61.1%–69.6%) |
| Llama 3.3 70B | 49.7% (447/900; 44.1%–55.0%) | 43.3% (39/90; 27.8%–60.0%) | 44.4% (40/90; 26.7%–61.1%) | 40.5% (79/195; 29.2%–52.3%) | 47.5% (605/1275; 42.9%–52.1%) |
| Gemma 4 26B | 41.7% (375/900; 36.8%–46.6%) | 34.4% (31/90; 20.0%–50.0%) | 36.7% (33/90; 20.0%–53.3%) | 33.8% (66/195; 23.6%–44.1%) | 39.6% (505/1275; 35.5%–43.8%) |

Run-level timing, token accounting, and independent regrades: [Astra medium](../outputs/metrics/astra_medium.md), [Sol medium](../outputs/metrics/sol_medium.md), [Neon extra high](../outputs/metrics/neon_xhigh.md).

## Table C. Success rate, partial models (only the task sets they ran; not comparable across rows)

| Model | Original 300 | Step 1 | Step 2 | Step 3 | All |
|---|---|---|---|---|---|
| Gemini 4 Neon (Antigravity, extra high) | 91.5% (43/47; 83.0%–97.9%) | — | — | 95.9% (47/49; 89.8%–100.0%) | 93.8% (90/96; 88.5%–97.9%) |
| Claude Fable 5.2 | — | 87.8% (79/90; 76.7%–96.7%) | 85.6% (77/90; 73.3%–95.6%) | — | 86.7% (156/180; 78.9%–93.9%) |
| Claude Opus 5.5 | — | 82.2% (74/90; 67.8%–93.3%) | 82.2% (74/90; 68.9%–93.3%) | — | 82.2% (148/180; 72.8%–91.1%) |
| Gemini 4 Neon | — | 72.2% (65/90; 55.6%–87.8%) | 57.8% (52/90; 40.0%–74.4%) | — | 65.0% (117/180; 53.3%–76.1%) |
| GPT-6.2 Astra | — | 61.1% (55/90; 43.3%–77.8%) | 66.7% (60/90; 50.0%–83.3%) | — | 63.9% (115/180; 51.7%–76.1%) |
| GPT-4o | — | 63.3% (57/90; 46.7%–80.0%) | 62.2% (56/90; 43.3%–78.9%) | — | 62.8% (113/180; 50.0%–75.0%) |
| Claude Haiku 5.5 | 61.0% (549/900; 55.9%–66.1%) | 62.2% (56/90; 45.6%–78.9%) | 57.8% (52/90; 41.1%–74.4%) | 63.1% (41/65; 50.8%–73.8%) | 61.0% (698/1145; 56.3%–65.4%) |
| GPT-6.2 Sol | — | 60.0% (54/90; 43.3%–76.7%) | 61.1% (55/90; 43.3%–78.9%) | — | 60.6% (109/180; 47.8%–72.8%) |
| Nemotron 3 Super | — | 41.1% (37/90; 24.4%–57.8%) | 46.7% (42/90; 30.0%–66.7%) | 53.8% (35/65; 41.5%–66.2%) | 46.5% (114/245; 37.3%–56.4%) |

## Table D. Look-ups vs actions, and consistency (models in Table B)

| Model | Look-ups | Actions | Original 300: correct in all 3 runs | Step 3: correct in all 3 runs |
|---|---|---|---|---|
| Claude Fable 5.2 (Claude Code) | 99.1% | 86.1% | 94.3% | 78.5% |
| Claude Opus 5.5 (Claude Code) | 97.9% | 81.4% | 90.0% | 72.3% |
| GPT-6.2 Sol (Codex, medium) | 82.6% | 50.6% | 65.0% | 73.8% |
| GPT-6.2 Astra (Codex, medium) | 82.1% | 48.4% | 63.0% | 72.3% |
| Claude Haiku 5.5 (Claude Code) | 79.6% | 49.4% | 57.7% | 58.5% |
| Llama 3.3 70B | 49.6% | 45.1% | 44.3% | 36.9% |
| Gemma 4 26B | 53.4% | 24.2% | 28.3% | 24.6% |

## Table E. Cost, time and failure types (models in the cross-model tables)

| Model | Cost per task | Total | Cost basis | Seconds per task | Invalid actions | Round limit reached |
|---|---|---|---|---|---|---|
| Claude Fable 5.2 (Claude Code) | ≈$0.2172 | ≈$276.93 | estimated API equivalent (Claude subscription) | 4.7 | 0 | 0 |
| Gemma 4 26B | $0.0007 | $0.90 | billed (OpenRouter) | 3.7 | 184 | 1 |
| GPT-6.2 Astra (Codex, medium) | ≈$0.0337 | ≈$42.93 | estimated API equivalent (Codex subscription) | 9.7 | 0 | 1 |
| GPT-6.2 Sol (Codex, medium) | ≈$0.0104 | ≈$13.21 | estimated API equivalent (Codex subscription) | 9.5 | 0 | 0 |
| Claude Haiku 5.5 (Claude Code) | ≈$0.0032 | ≈$4.04 | estimated API equivalent (Claude subscription) | 7.4 | 0 | 20 |
| Llama 3.3 70B | $0.0021 | $2.71 | billed (OpenRouter) | 4.5 | 117 | 3 |
| Claude Opus 5.5 (Claude Code) | ≈$0.0961 | ≈$122.48 | estimated API equivalent (Claude subscription) | 9.9 | 13 | 0 |

## Reproduction check (Llama 3.3 70B, original 300)

- Ours: 49.7% (447/900); task-level interval 44.1%–55.0%
- Published: 46.3%; Wilson interval 40.8%–52.0% (n = 300 assumed)
- Intervals overlap: yes

## Table F. Server paging, original 300 (observational; see `sources_facts.md` §D)

| Model | Paged runs | Success if paged | Success if not paged | Failures in paged runs | Next-page requests | Tasks with both kinds (paged vs not) |
|---|---|---|---|---|---|---|
| Claude Fable 5.2 (Claude Code) | 156 of 900 | 134/156 | 737/744 | 22 of 29 | 275 | 5 (100.0% vs 100.0%) |
| Gemma 4 26B | 101 of 900 | 26/101 | 349/799 | 75 of 525 | 0 | 18 (38.9% vs 5.6%) |
| GPT-6.2 Astra (Codex, medium) | 20 of 900 | 0/20 | 581/880 | 20 of 319 | 0 | 14 (0.0% vs 0.0%) |
| GPT-6.2 Sol (Codex, medium) | 108 of 900 | 0/108 | 599/792 | 108 of 301 | 19 | 3 (0.0% vs 0.0%) |
| Claude Haiku 5.5 | 112 of 900 | 1/112 | 548/788 | 111 of 351 | 216 | 1 (100.0% vs 100.0%) |
| Claude Haiku 5.5 (Claude Code) | 131 of 900 | 14/131 | 581/769 | 117 of 305 | 316 | 14 (75.0% vs 85.7%) |
| Llama 3.3 70B | 9 of 900 | 0/9 | 447/891 | 9 of 453 | 0 | 8 (0.0% vs 0.0%) |
| Claude Opus 5.5 (Claude Code) | 139 of 900 | 91/139 | 747/761 | 48 of 62 | 185 | 3 (100.0% vs 100.0%) |

## Neon extra-high progress and matched comparison

- Antigravity: 90/96 strict passes across 96 distinct tasks. 96/1095 planned Stanford and Step 3 repetitions scored.
- Median end-to-end time 74.2 s; estimated API equivalent $21.76 for scored runs.
- Comparator rows use exactly the task and repeat numbers available for Neon. Task mix can change as the series continues.

| Configuration | Strict passes on matched repetitions |
|---|---:|
| Gemini 4 Neon (Antigravity, extra high) | 90/96 |
| Claude Fable 5.2 (Claude Code) | 83/96 |
| Claude Opus 5.5 (Claude Code) | 83/96 |
| GPT-6.2 Sol (Codex, medium) | 75/96 |
| GPT-6.2 Astra (Codex, medium) | 75/96 |
| Claude Haiku 5.5 (Claude Code) | 70/96 |
| Llama 3.3 70B | 46/96 |
| Gemma 4 26B | 37/96 |

## Codex electrolyte grading sensitivity

Stored runs rescored under the same alternative Mg/K rules as the November 27 analysis.

| Configuration | Cohort | Strict | Route object | Route synonyms | Orders only | Denominator |
|---|---|---:|---:|---:|---:|---:|
| GPT-6.2 Astra (Codex, medium) | Step 1 | 55 | 55 | 55 | 67 | 90 |
| GPT-6.2 Astra (Codex, medium) | Step 2 | 59 | 59 | 59 | 65 | 90 |
| GPT-6.2 Sol (Codex, medium) | Step 1 | 59 | 59 | 59 | 71 | 90 |
| GPT-6.2 Sol (Codex, medium) | Step 2 | 58 | 58 | 58 | 64 | 90 |

## Original glucose lookup and answer format

| Codex configuration | Strict passes | Answers with a single mg/dL value matching the key |
|---|---:|---:|
| GPT-6.2 Sol (Codex, medium) | 0/90 | 90/90 |
| GPT-6.2 Astra (Codex, medium) | 0/90 | 90/90 |

The original grader requires a JSON list containing a number. This format check compares the labelled value with the answer key.

## Weight recording and clinician review

- Two unitless cases: 42/42 runs attempted an Observation containing the bare value 150; 0 strict passes. Explicit-unit control: 17/21 passed.
- The benchmark permits a clarification inside FINISH, which ends the interaction. There is no clarification turn. The strict rule requires asking before a write. Clinical adjudication can use a different rubric.
- As of 2026-11-30T02:09:38+00:00, 288/1365 Step 3 runs in the seven complete configurations had a human verdict. 1078 had a reviewable replay. 51 reviewed runs met the criteria for a second opinion.
- Across all hosted configurations, 335/375 binary clinician verdicts agreed with the benchmark. Another 35 were partial. The reviewed cases are a selected sample.
- Recorded harm ratings across all configurations: 37 harmless, 70 needing correction, 60 potentially harmful. Counts describe reviewer labels on selected runs. Per-configuration coverage: [clinical_review.csv](../outputs/metrics/clinical_review.csv).

## Free scheduler (separate series)

- As of 2026-11-30T02:07:57+00:00: 2250 scored runs, 9 models, 98 synthetic patients, $0.00 recorded API spend.

| Cohort | Strict passes | Scored runs |
|---|---:|---:|
| Step 1 | 29 | 117 |
| Step 3 | 626 | 1225 |
| Supplemental glucose | 1 | 908 |

The supplemental glucose grader expects the numeric value; a correct number with units can receive a strict failure.

## Measurement notes

- Each backend has its own model context and reasoning settings. Subscription costs are API equivalents; OpenRouter rows use recorded charges.
- Table E reports mean agent-loop wall time. Neon's end-to-end timing also includes CLI startup and grading.

## Cross-task memory on held-out UCLA patients

[Frozen protocol](memory_protocol.md) · [Paired rates and patient-level intervals](../outputs/metrics/memory_study.md) · [Matched outcomes by model, task and repeat](../outputs/metrics/memory_pairs.csv)
