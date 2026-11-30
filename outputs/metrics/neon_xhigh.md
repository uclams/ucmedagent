# Gemini 4 Neon · extra-high reasoning (`agy` CLI)

Updated 2026-11-30 02:07 UTC. **96 of 1,095** planned Step 3 + Stanford repetitions scored.

Each case runs in an isolated empty workspace through the Antigravity CLI (`gemini-4-neon-xhigh`, zero-tool `medagentbench` agent, strict permission denials) and is scored with the repository’s strict reference grader.

| Cohort | Scored / planned | Strict passes | Accuracy (95% CI) | Median case | P95 case | API est. (cached mix) | API est. (uncached) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original | 47 / 900 | 43 | 91.5% (80.1%–96.6%) | 74.1 s | 120.5 s | $9.94 | $15.17 |
| Step 3 | 49 / 195 | 47 | 95.9% (86.3%–98.9%) | 74.1 s | 260.8 s | $11.82 | $18.67 |
| All Neon XHigh (Step 3 + Original) | 96 / 1095 | 90 | 93.8% (87.0%–97.1%) | 74.1 s | 211.8 s | $21.76 | $33.84 |

> **Existing OpenRouter Steps 1 & 2 (separate backend/effort):** `outputs/runs/gemini-4-neon.jsonl` has 180/180 runs (Step 1: 65/90, Step 2: 52/90, actual OpenRouter spend **$16.36**). Because OpenRouter ran at default (`medium`) effort without CLI overhead, it is reported separately from this `xhigh` CLI run.

## Timing, tokens & API price estimates

- **Elapsed wall clock (first start → latest finish):** 294.1 min across 96 cases and 405 model turns (4.22 turns/case).
- **Latency:** turn wall 12.01 s median / 64.95 s p95 (model duration 10.43 s median / 64.87 s p95); mean end-to-end case time (including CLI startup & grading) 88.18 s.
- **Tokens:** 6,904,630 total input (2,664,004 uncached + 4,240,626 cache reads, **61.4%** cache hit rate); 875,226 output tokens (**855,904** thinking/reasoning = 97.8%, 19,322 visible text).
- **Mean tokens per case:** 71,923 input (44,173 cached), 9,117 output (8,916 thinking).

### Estimated API cost (as if billed on paid API)

Rates (`google/gemini-4-neon`, Google AI Studio / Vertex / OpenRouter standard paid tier, checked 2026-11-29): **$3.00/1M** uncached input, **$0.15/1M** cached input read (95% discount), **$15.00/1M** output + internal reasoning tokens. Actual billed API spend for this run: **$0.00** (Antigravity subscription, `useG1Credits: false`).

| Pricing basis | Scored runs cost | Mean / case | Projected full 1,095 runs |
|---|---:|---:|---:|
| **Standard API (observed CLI cache mix)** | **$21.76** | $0.2266 | **$237.34** |
| Standard API (CLI token mix, uncached input) | $33.84 | $0.3525 | $364.87 |
| Direct API est. (minus ~5,876 tok/turn CLI overhead, cached mix) | $16.41 | $0.1709 | $177.55 |
| Direct API est. (minus ~5,876 tok/turn CLI overhead, uncached) | $26.70 | $0.2782 | $291.28 |
| Batch / Flex API tier (50% off standard, cached mix) | $10.88 | $0.1133 | $118.67 |

Recorded 6 interrupted/deferred attempt(s) outside the score denominator; their metered turns add **$0.64** in estimated API cost.

## Antigravity subscription quota observed

- Start: 5-hour remaining **83%**, weekly remaining **59%**.
- Latest: 5-hour remaining **89%** (resets 2026-11-30T07:03:13Z), weekly remaining **34%** (resets 2026-12-03T15:19:14Z).

## Outcomes & consistency

- Statuses: 94 `completed`, 2 `task_limit_reached`.

## Step 3 results by case role

| Role | Strict passes / runs | Accuracy (95% CI) | Median case | Mean API est. |
|---|---:|---:|---:|---:|
| case | 21 / 22 | 95.5% (78.2%–99.2%) | 62.1 s | $0.1922 |
| control | 12 / 13 | 92.3% (66.7%–98.6%) | 85.8 s | $0.3347 |
| core | 12 / 12 | 100.0% (75.8%–100.0%) | 75.4 s | $0.2265 |
| extra | 2 / 2 | 100.0% (34.2%–100.0%) | 101.8 s | $0.2604 |

## Look-up vs action tasks

| Cohort | Kind | Strict passes / runs | Accuracy (95% CI) | Median case |
|---|---|---:|---:|---:|
| Original | action | 17 / 21 | 81.0% (60.0%–92.3%) | 99.1 s |
| Original | lookup | 26 / 26 | 100.0% (87.1%–100.0%) | 52.4 s |
| Step 3 | action | 11 / 13 | 84.6% (57.8%–95.7%) | 129.4 s |
| Step 3 | lookup | 36 / 36 | 100.0% (90.4%–100.0%) | 63.7 s |

Full task-family (`base_type`) breakdowns are in [neon_xhigh_subgroups.csv](neon_xhigh_subgroups.csv).

## Matched Opus 5.5 (Claude Code) comparison

Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs Claude Opus 5.5 (`high`, Claude Code).

| Cohort | Pairs | Neon XHigh passes | Opus 5.5 (Claude Code) passes | Only Neon passed | Only Opus 5.5 (Claude Code) passed |
|---|---:|---:|---:|---:|---:|
| Original | 47 | 43 | 44 | 0 | 1 |
| Step 3 | 49 | 47 | 39 | 9 | 1 |
| All (Step 3 + Original) | 96 | 90 | 83 | 9 | 2 |

## Matched GPT-6.2 Astra (Codex) comparison

Matched `(task, repeat)` pairs: Gemini 4 Neon (`xhigh`, `agy`) vs GPT-6.2 Astra (`medium`, Codex).

| Cohort | Pairs | Neon XHigh passes | GPT-6.2 Astra (Codex) passes | Only Neon passed | Only GPT-6.2 Astra (Codex) passed |
|---|---:|---:|---:|---:|---:|
| Original | 47 | 43 | 34 | 9 | 0 |
| Step 3 | 49 | 47 | 41 | 7 | 1 |
| All (Step 3 + Original) | 96 | 90 | 75 | 16 | 1 |
