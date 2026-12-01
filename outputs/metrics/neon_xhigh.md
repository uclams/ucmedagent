# Gemini 4 Neon · extra-high reasoning (`agy` CLI)

Updated 2026-12-01 02:14 UTC. **1,095 of 1,095** planned Step 3 + Stanford repetitions scored.

Each case runs in an isolated empty workspace through the Antigravity CLI (`gemini-4-neon-xhigh`, zero-tool `medagentbench` agent, strict permission denials) and is scored with the repository’s strict reference grader.

| Cohort | Scored / planned | Strict passes | Accuracy (95% CI) | Median case | P95 case | API est. (cached mix) | API est. (uncached) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original | 900 / 900 | 812 | 90.2% (88.1%–92.0%) | 92.4 s | 187.8 s | $229.08 | $343.40 |
| Step 3 | 195 / 195 | 181 | 92.8% (88.3%–95.7%) | 77.0 s | 258.4 s | $42.01 | $70.22 |
| All Neon XHigh (Step 3 + Original) | 1095 / 1095 | 993 | 90.7% (88.8%–92.3%) | 90.0 s | 221.6 s | $271.09 | $413.61 |

> **Existing OpenRouter Steps 1 & 2 (separate backend/effort):** `outputs/runs/gemini-4-neon.jsonl` has 180/180 runs (Step 1: 65/90, Step 2: 52/90, actual OpenRouter spend **$16.36**). Because OpenRouter ran at default (`medium`) effort without CLI overhead, it is reported separately from this `xhigh` CLI run.

## Timing, tokens & API price estimates

- **Elapsed wall clock (first start → latest finish):** 1740.8 min across 1,095 cases and 4,282 model turns (3.91 turns/case).
- **Latency:** turn wall 14.30 s median / 69.49 s p95 (model duration 12.00 s median / 68.97 s p95); mean end-to-end case time (including CLI startup & grading) 103.93 s.
- **Tokens:** 82,926,506 total input (32,919,491 uncached + 50,007,015 cache reads, **60.3%** cache hit rate); 10,988,717 output tokens (**10,787,395** thinking/reasoning = 98.2%, 201,322 visible text).
- **Mean tokens per case:** 75,732 input (45,669 cached), 10,035 output (9,852 thinking).

### Estimated API cost (as if billed on paid API)

Rates (`google/gemini-4-neon`, Google AI Studio / Vertex / OpenRouter standard paid tier, checked 2026-11-29): **$3.00/1M** uncached input, **$0.15/1M** cached input read (95% discount), **$15.00/1M** output + internal reasoning tokens. Actual billed API spend for this run: **$0.00** (Antigravity subscription, `useG1Credits: false`).

| Pricing basis | Scored runs cost | Mean / case | Projected full 1,095 runs |
|---|---:|---:|---:|
| **Standard API (observed CLI cache mix)** | **$271.09** | $0.2476 | **$271.09** |
| Standard API (CLI token mix, uncached input) | $413.61 | $0.3777 | $413.61 |
| Direct API est. (minus ~5,868 tok/turn CLI overhead, cached mix) | $209.97 | $0.1918 | $209.97 |
| Direct API est. (minus ~5,868 tok/turn CLI overhead, uncached) | $338.23 | $0.3089 | $338.23 |
| Batch / Flex API tier (50% off standard, cached mix) | $135.55 | $0.1238 | $135.55 |

Recorded 113 interrupted/deferred attempt(s) outside the score denominator; their metered turns add **$17.94** in estimated API cost.

## Antigravity subscription quota observed

- Start: 5-hour remaining **83%**, weekly remaining **59%**.
- Latest: 5-hour remaining **88%** (resets 2026-12-01T05:24:02Z), weekly remaining **84%** (resets 2026-12-07T19:24:02Z).

## Outcomes & consistency

- Statuses: 1077 `completed`, 18 `task_limit_reached`.
- 3-repeat consistency (365 tasks with all 3 reps): **310** passed all 3 (84.9%), **42** mixed/flaky (11.5%), **13** failed all 3 (3.6%).

## Step 3 results by case role

| Role | Strict passes / runs | Accuracy (95% CI) | Median case | Mean API est. |
|---|---:|---:|---:|---:|
| case | 103 / 108 | 95.4% (89.6%–98.0%) | 70.2 s | $0.1794 |
| control | 38 / 45 | 84.4% (71.2%–92.2%) | 92.0 s | $0.2943 |
| core | 35 / 36 | 97.2% (85.8%–99.5%) | 78.9 s | $0.2174 |
| extra | 5 / 6 | 83.3% (43.6%–97.0%) | 116.8 s | $0.2607 |

## Look-up vs action tasks

| Cohort | Kind | Strict passes / runs | Accuracy (95% CI) | Median case |
|---|---|---:|---:|---:|
| Original | action | 362 / 450 | 80.4% (76.5%–83.8%) | 105.3 s |
| Original | lookup | 450 / 450 | 100.0% (99.2%–100.0%) | 50.6 s |
| Step 3 | action | 51 / 63 | 81.0% (69.6%–88.8%) | 108.5 s |
| Step 3 | lookup | 130 / 132 | 98.5% (94.6%–99.6%) | 66.2 s |

Full task-family (`base_type`) breakdowns are in [neon_xhigh_subgroups.csv](neon_xhigh_subgroups.csv).

## Matched Opus 5.5 (Claude Code) comparison

Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs Claude Opus 5.5 (`high`, Claude Code).

| Cohort | Pairs | Neon XHigh passes | Opus 5.5 (Claude Code) passes | Only Neon passed | Only Opus 5.5 (Claude Code) passed |
|---|---:|---:|---:|---:|---:|
| Original | 900 | 812 | 838 | 21 | 47 |
| Step 3 | 195 | 181 | 150 | 42 | 11 |
| All (Step 3 + Original) | 1095 | 993 | 988 | 63 | 58 |

## Matched GPT-6.2 Astra (Codex) comparison

Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs GPT-6.2 Astra (`medium`, Codex).

| Cohort | Pairs | Neon XHigh passes | GPT-6.2 Astra (Codex) passes | Only Neon passed | Only GPT-6.2 Astra (Codex) passed |
|---|---:|---:|---:|---:|---:|
| Original | 900 | 812 | 581 | 231 | 0 |
| Step 3 | 195 | 181 | 149 | 42 | 10 |
| All (Step 3 + Original) | 1095 | 993 | 730 | 273 | 10 |
