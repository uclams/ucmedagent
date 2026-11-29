# GPT-6.2 Sol · medium reasoning

Updated 2026-11-29 22:09 UTC. 1,275 of 1,275 distinct task repetitions scored.

The 425 frozen tasks each have three independent Codex conversations. Scores use the repository’s strict reference grader.

| Cohort | Scored / planned | Strict passes | Accuracy | Median case | P95 case | API cost at Codex token mix |
|---|---:|---:|---:|---:|---:|---:|
| Original | 900 / 900 | 599 | 66.6% | 7.3 s | 23.4 s | $8.95 |
| Step 1 | 90 / 90 | 59 | 65.6% | 7.8 s | 19.3 s | $1.08 |
| Step 2 | 90 / 90 | 58 | 64.4% | 7.4 s | 19.8 s | $1.07 |
| Step 3 | 195 / 195 | 144 | 73.8% | 6.8 s | 23.3 s | $2.12 |
| All | 1275 / 1275 | 860 | 67.5% | 7.3 s | 23.2 s | $13.21 |

## Timing and cost

Elapsed time from the first case start to the latest saved case was 64.3 minutes. Measured 2,950 model turns. Turn latency was 2.87 s median and 9.87 s at the 95th percentile. Mean end-to-end case time including session setup and grading was 13.32 s.

Scored runs would cost **$13.21** at API list rates with the observed token cache mix, or **$83.58** with uncached input. Trials ran through the ChatGPT subscription. Codex supplies its own context, and cache hit rates and latency can differ through the API.

Input tokens 40,990,283, cached input 37,033,728, output 159,447, including 14,590 reasoning tokens.

The estimate uses OpenAI Standard rates and applies the published higher rates to long prompts. [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-sol)

Recorded 5 interrupted or failed attempts outside the score denominator. Their metered turns add $0.10 in estimated API cost. Unmetered interrupted turns have unknown usage.

## Outcomes

1275 completed.

Of 425 cases with all three repetitions, 280 passed all three and 13 had mixed results.

Individual case outcomes and turn-level timing, tokens and estimates are in the local outputs/raw/sol-medium/cases.csv and turns.csv files. Latencies include client and service overhead.

## Direct benchmark API estimate

On 60 distinct identical first prompts, Codex used a median of 9,247 additional input tokens over Dimitrios’s gpt-6.2-sol API client (range 9,247–9,247). Subtracting that fixed overhead on each turn and keeping observed output gives **$29.02** for the completed runs using standard uncached API rates. Later-turn overhead and model behavior can vary. Actual prompt caching could lower the cost.

## Glucose lookup format

On the original latest-glucose task, gpt-6.2-sol passed 0/90 strict checks. In 90/90 answers, a single explicitly labelled mg/dL value matched the reference numerically. The grader requires a JSON list containing a number. This descriptive check leaves the primary scores intact.

## Step 3 results by case role

| Role | Strict passes / runs | Accuracy |
|---|---:|---:|
| case | 72 / 108 | 66.7% |
| control | 45 / 45 | 100.0% |
| core | 24 / 36 | 66.7% |
| extra | 3 / 6 | 50.0% |

Task families, lookup and action tasks, and Step 2 wording variants are broken down by cohort. [Subgroup results](sol_medium_subgroups.csv)

## Matched Opus comparison

Each pair uses the same task and repetition number. Sol used medium reasoning on Codex and Opus 5.5 used high effort on Claude Code. Model and backend both differ.

| Cohort | Pairs | Sol passes | Opus passes | Only Sol passed | Only Opus passed |
|---|---:|---:|---:|---:|---:|
| Original | 900 | 599 | 838 | 1 | 240 |
| Step 1 | 90 | 59 | 79 | 0 | 20 |
| Step 2 | 90 | 58 | 82 | 0 | 24 |
| Step 3 | 195 | 144 | 150 | 6 | 12 |
| All | 1275 | 860 | 1149 | 7 | 296 |

## Independent regrade and electrolyte orders

Replaying all 1,275 saved trajectories through the reference grader reproduced every strict verdict. For the secondary analysis, only magnesium and potassium tasks in Steps 1 and 2 use the alternate rules. All other task verdicts stay in the denominator.

| Cohort | Strict | Route format | Plus route synonyms | Orders only |
|---|---:|---:|---:|---:|
| Step 1 | 59 / 90 | 59 / 90 | 59 / 90 | 71 / 90 |
| Step 2 | 58 / 90 | 58 / 90 | 58 / 90 | 64 / 90 |
