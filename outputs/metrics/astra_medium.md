# GPT-6.2 Astra · medium reasoning

Updated 2026-11-29 20:23 UTC. 1,275 of 1,275 distinct task repetitions scored.

The 425 frozen tasks each have three independent Codex conversations. Scores use the repository’s strict reference grader.

| Cohort | Scored / planned | Strict passes | Accuracy | Median case | P95 case | API cost at Codex token mix |
|---|---:|---:|---:|---:|---:|---:|
| Original | 900 / 900 | 581 | 64.6% | 8.4 s | 16.1 s | $26.54 |
| Step 1 | 90 / 90 | 55 | 61.1% | 8.1 s | 16.1 s | $3.26 |
| Step 2 | 90 / 90 | 59 | 65.6% | 10.6 s | 18.0 s | $4.82 |
| Step 3 | 195 / 195 | 149 | 76.4% | 8.8 s | 22.8 s | $8.31 |
| All | 1275 / 1275 | 844 | 66.2% | 8.5 s | 17.2 s | $42.93 |

## Timing and cost

Elapsed time from the first case start to the latest saved case was 48.8 minutes. Measured 2,942 model turns. Turn latency was 3.34 s median and 6.96 s at the 95th percentile. Mean end-to-end case time including session setup and grading was 13.12 s.

Scored runs would cost **$42.93** at API list rates with the observed token cache mix, or **$317.07** with uncached input. Trials ran through the ChatGPT subscription. Codex supplies its own context, and cache hit rates and latency can differ through the API.

Input tokens 38,985,994, cached input 36,071,168, output 129,496, including 1,616 reasoning tokens.

Standard rates per million tokens are $8 input, $0.40 cached input and $40 output. The estimator applies the published higher rates to long prompts. [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-astra)

Recorded 2 interrupted or failed attempts outside the score denominator. Their metered turns add $0.02 in estimated API cost. Unmetered interrupted turns have unknown usage.

## Outcomes

1274 completed, 1 task_limit_reached.

Of 425 cases with all three repetitions, 273 passed all three and 14 had mixed results.

Individual case outcomes and turn-level timing, tokens and estimates are in the local outputs/raw/astra-medium/cases.csv and turns.csv files. Latencies include client and service overhead.

## Direct benchmark API estimate

On 60 distinct identical first prompts, Codex used a median of 9,247 additional input tokens over Dimitrios’s Astra API client (range 9,247–9,247). Subtracting that fixed overhead on each turn and keeping observed output gives **$99.43** for the completed runs using standard uncached API rates. Later-turn overhead and model behavior can vary. Actual prompt caching could lower the cost.

## Glucose lookup format

On the original latest-glucose task, Astra passed 0/90 strict checks. In 90/90 answers, a single explicitly labelled mg/dL value matched the reference numerically. The grader requires a JSON list containing a number. Astra put clinical text in the list. This descriptive check leaves the primary scores intact.

## Step 3 results by case role

| Role | Strict passes / runs | Accuracy |
|---|---:|---:|
| case | 76 / 108 | 70.4% |
| control | 44 / 45 | 97.8% |
| core | 26 / 36 | 72.2% |
| extra | 3 / 6 | 50.0% |

Task families, lookup and action tasks, and Step 2 wording variants are broken down by cohort. [Subgroup results](astra_medium_subgroups.csv)

## Matched Opus comparison

Each pair uses the same task and repetition number. Astra used medium reasoning on Codex and Opus 5.5 used high effort on Claude Code. Model and backend both differ.

| Cohort | Pairs | Astra passes | Opus passes | Only Astra passed | Only Opus passed |
|---|---:|---:|---:|---:|---:|
| Original | 900 | 581 | 838 | 1 | 258 |
| Step 1 | 90 | 55 | 79 | 0 | 24 |
| Step 2 | 90 | 59 | 82 | 0 | 23 |
| Step 3 | 195 | 149 | 150 | 9 | 10 |
| All | 1275 | 844 | 1149 | 10 | 315 |

## Independent regrade and electrolyte orders

Replaying all 1,275 saved trajectories through the reference grader reproduced every strict verdict. For the secondary analysis, only magnesium and potassium tasks in Steps 1 and 2 use the alternate rules. All other task verdicts stay in the denominator.

| Cohort | Strict | Route format | Plus route synonyms | Orders only |
|---|---:|---:|---:|---:|
| Step 1 | 55 / 90 | 55 / 90 | 55 / 90 | 67 / 90 |
| Step 2 | 59 / 90 | 59 / 90 | 59 / 90 | 65 / 90 |
