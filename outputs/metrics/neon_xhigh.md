# Gemini 4 Neon · extra-high reasoning (`agy` CLI)

Updated 2026-11-29 22:32 UTC. **90 of 1,095** planned Step 3 + Stanford repetitions scored.

Each case runs in an isolated empty workspace through the Antigravity CLI (`gemini-4-neon-xhigh`, zero-tool `medagentbench` agent, strict permission denials) and is scored with the repository’s strict reference grader.

| Cohort | Scored / planned | Strict passes | Accuracy (95% CI) | Median case | P95 case | API est. (cached mix) | API est. (uncached) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original | 44 / 900 | 40 | 90.9% (78.8%–96.4%) | 73.6 s | 120.5 s | $9.10 | $13.80 |
| Step 3 | 46 / 195 | 44 | 95.7% (85.5%–98.8%) | 74.2 s | 262.1 s | $11.39 | $17.84 |
| All Neon XHigh (Step 3 + Original) | 90 / 1095 | 84 | 93.3% (86.2%–96.9%) | 74.0 s | 226.9 s | $20.49 | $31.63 |

> **Existing OpenRouter Steps 1 & 2 (separate backend/effort):** `outputs/runs/gemini-4-neon.jsonl` has 180/180 runs (Step 1: 65/90, Step 2: 52/90, actual OpenRouter spend **$16.36**). Because OpenRouter ran at default (`medium`) effort without CLI overhead, it is reported separately from this `xhigh` CLI run.

## Timing, tokens & API price estimates

- **Elapsed wall clock (first start → latest finish):** 33.2 min across 90 cases and 376 model turns (4.18 turns/case).
- **Latency:** turn wall 11.89 s median / 67.82 s p95 (model duration 10.28 s median / 67.72 s p95); mean end-to-end case time (including CLI startup & grading) 88.89 s.
- **Tokens:** 6,377,676 total input (2,467,093 uncached + 3,910,583 cache reads, **61.3%** cache hit rate); 833,456 output tokens (**815,480** thinking/reasoning = 97.8%, 17,976 visible text).
- **Mean tokens per case:** 70,863 input (43,451 cached), 9,261 output (9,061 thinking).

### Estimated API cost (as if billed on paid API)

Rates (`google/gemini-4-neon`, Google AI Studio / Vertex / OpenRouter standard paid tier, checked 2026-11-29): **$3.00/1M** uncached input, **$0.15/1M** cached input read (95% discount), **$15.00/1M** output + internal reasoning tokens. Actual billed API spend for this run: **$0.00** (Antigravity subscription, `useG1Credits: false`).

| Pricing basis | Scored runs cost | Mean / case | Projected full 1,095 runs |
|---|---:|---:|---:|
| **Standard API (observed CLI cache mix)** | **$20.49** | $0.2277 | **$234.49** |
| Standard API (CLI token mix, uncached input) | $31.63 | $0.3515 | $357.84 |
| Direct API est. (minus ~5,876 tok/turn CLI overhead, cached mix) | $15.52 | $0.1724 | $175.66 |
| Direct API est. (minus ~5,876 tok/turn CLI overhead, uncached) | $25.01 | $0.2779 | $285.45 |
| Batch / Flex API tier (50% off standard, cached mix) | $10.24 | $0.1138 | $117.24 |

Recorded 6 interrupted/deferred attempt(s) outside the score denominator; their metered turns add **$0.64** in estimated API cost.

## Antigravity subscription quota observed

- Start: 5-hour remaining **83%**, weekly remaining **59%**.
- Latest: 5-hour remaining **1%** (resets 2026-11-30T02:03:13Z), weekly remaining **38%** (resets 2026-12-03T15:19:14Z).

## Outcomes & consistency

- Statuses: 88 `completed`, 2 `task_limit_reached`.

## Step 3 results by case role

| Role | Strict passes / runs | Accuracy (95% CI) | Median case | Mean API est. |
|---|---:|---:|---:|---:|
| case | 18 / 19 | 94.7% (75.4%–99.1%) | 60.4 s | $0.1998 |
| control | 12 / 13 | 92.3% (66.7%–98.6%) | 85.8 s | $0.3347 |
| core | 12 / 12 | 100.0% (75.8%–100.0%) | 75.4 s | $0.2265 |
| extra | 2 / 2 | 100.0% (34.2%–100.0%) | 101.8 s | $0.2604 |

## Look-up vs action tasks

| Cohort | Kind | Strict passes / runs | Accuracy (95% CI) | Median case |
|---|---|---:|---:|---:|
| Original | action | 16 / 20 | 80.0% (58.4%–91.9%) | 101.5 s |
| Original | lookup | 24 / 24 | 100.0% (86.2%–100.0%) | 43.5 s |
| Step 3 | action | 10 / 12 | 83.3% (55.2%–95.3%) | 136.4 s |
| Step 3 | lookup | 34 / 34 | 100.0% (89.8%–100.0%) | 63.7 s |

Full task-family (`base_type`) breakdowns are in [neon_xhigh_subgroups.csv](neon_xhigh_subgroups.csv).

## Matched Opus 5.5 (Claude Code) comparison

Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs Claude Opus 5.5 (`high`, Claude Code).

| Cohort | Pairs | Neon XHigh passes | Opus 5.5 (Claude Code) passes | Only Neon passed | Only Opus 5.5 (Claude Code) passed |
|---|---:|---:|---:|---:|---:|
| Original | 44 | 40 | 41 | 0 | 1 |
| Step 3 | 46 | 44 | 36 | 9 | 1 |
| All (Step 3 + Original) | 90 | 84 | 77 | 9 | 2 |

## Matched GPT-6.2 Astra (Codex) comparison

Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs GPT-6.2 Astra (`medium`, Codex).

| Cohort | Pairs | Neon XHigh passes | GPT-6.2 Astra (Codex) passes | Only Neon passed | Only GPT-6.2 Astra (Codex) passed |
|---|---:|---:|---:|---:|---:|
| Original | 44 | 40 | 32 | 8 | 0 |
| Step 3 | 46 | 44 | 38 | 7 | 1 |
| All (Step 3 + Original) | 90 | 84 | 70 | 15 | 1 |
