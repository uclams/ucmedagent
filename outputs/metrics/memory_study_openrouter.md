# Learning from mistakes on the UCLA benchmark

Llama 3.3 70B Instruct and Gemma 4 26B A4B each generated lessons from their own archived training failures. Both had three fresh attempts per condition on 83 held-out tasks across 69 patients. The training set contained 42 tasks on 34 different patients.

| Model | Without lessons | With lessons | Change in percentage points (95% CI) | Improved / worsened pairs | Actual charge |
|---|---:|---:|---:|---:|---:|
| Llama 3.3 70B | 107/249 (43.0%) | 73/249 (29.3%) | -13.7 (-22.35 to -5.13) | 14 / 48 | $0.6517 |
| Gemma 4 26B | 72/249 (28.9%) | 84/249 (33.7%) | +4.8 (-4.26 to +13.95) | 45 / 33 | $0.3853 |

OpenRouter billed $1.0370 including lesson generation and both arms. All 996 trajectories were regraded independently with the frozen strict scorer. All 125 UCLA reference answers passed the same scorer. The matched intervals resample patients with their tasks and repetitions together (10,000 draws). Scores measure benchmark performance on this held-out cohort.

## Results by step

| Model | UCLA step | Without lessons | With lessons | Difference (pp) |
|---|---|---:|---:|---:|
| Llama 3.3 70B | Step 1 | 24/60 | 19/60 | -8.3 |
| Llama 3.3 70B | Step 2 | 25/60 | 17/60 | -13.3 |
| Llama 3.3 70B | Step 3 | 58/129 | 37/129 | -16.3 |
| Gemma 4 26B | Step 1 | 24/60 | 24/60 | +0.0 |
| Gemma 4 26B | Step 2 | 15/60 | 28/60 | +21.7 |
| Gemma 4 26B | Step 3 | 33/129 | 32/129 | -0.8 |

## Lesson generation, latency and spending

| Model | Lessons / eligible failures | Lesson charge | Without lessons | With lessons | Median seconds per run, without / with lessons | Longest run in minutes, without / with lessons |
|---|---:|---:|---:|---:|---:|---:|
| Llama 3.3 70B | 28/28 | $0.0034 | $0.2913 | $0.3570 | 7.68 / 7.18 | 0.8 / 60.3 |
| Gemma 4 26B | 28/30 | $0.0017 | $0.1624 | $0.2213 | 2.78 / 2.58 | 3.6 / 7.5 |

Llama 3.3 70B reached the context limit in 1 memory-arm run. Its longest response in that arm contained 87,472 output tokens. OpenRouter reported a charge of $0.0000 for that response.

Gemma 4 26B reached the context limit in 1 memory-arm run. Its longest response in that arm contained 128,000 output tokens. OpenRouter reported a charge of $0.0361 for that response.

The frozen scorer counted grader exceptions as failures (Llama 3.3 70B 0 without lessons and 0 with lessons, Gemma 4 26B 7 without lessons and 1 with lessons). The independent regrade checked the exception status as well as the pass/fail outcome.

## Tool-protocol failures

An unrecognized action ends the run before the agent can submit a final answer. This outcome contributes to the strict benchmark score.

| Model | Runs ending on an unrecognized action, without lessons | With lessons |
|---|---:|---:|
| Llama 3.3 70B | 12/249 | 85/249 |
| Gemma 4 26B | 46/249 | 101/249 |

Both arms used the same OpenRouter model ID, temperature zero, price filters, case prompt, local FHIR chart and eight-round tool loop. The treatment received the frozen lessons in a system message. OpenRouter selected eligible providers per request, and each provider applied its default output-token limit. The receipt totals include all billed requests. Raw prompts and trajectories stay in the restricted experiment archive. All scores here are automatic. The experiment adds zero clinician grading or harm-review assignments.

[Protocol](../../paper/memory_protocol.md) · [Paired scores](memory_pairs_openrouter.csv) · [Token counts, provider mix and billing by arm](memory_study_openrouter.json) · [Frozen bank fingerprints](../../ucla/experiments/ucla-memory-v1-openrouter-banks.json)
