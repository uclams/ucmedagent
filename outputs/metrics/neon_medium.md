# Gemini 4 Neon Medium (`agy` CLI) — Complete 425-Task Benchmark Coverage

Complete 3-repetition baseline evaluation of `gemini-4-neon-medium` via Antigravity CLI (`agy` 1.5.20, zero-tool custom agent, `useG1Credits: false`, `$0` billed) across all **425** MedAgentBench tasks (**1,275** baseline runs: 900 Stanford `original` + 375 UCLA Steps 1–3 from `ucla-memory-v1-neon-medium`).

| Cohort | Passed / Total | Pass Rate (95% Wilson CI) | Median / p95 s | Input Tokens (Cache %) | Output Tokens (Thinking %) | Est. API USD (Cached) | Est. API USD (Uncached) | Est. Batch/Flex |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Stanford (original) | 867/900 | 96.3% (94.9–97.4%) | 22.3 / 43.0 | 30,879,845 (50.8%) | 1,477,906 (93.3%) | $70.07 | $114.81 | $35.03 |
| Step 1 (new_patient) | 82/90 | 91.1% (83.4–95.4%) | 24.7 / 45.8 | 2,865,099 (49.9%) | 145,127 (92.3%) | $6.70 | $10.77 | $3.35 |
| Step 2 (reworded) | 68/90 | 75.6% (65.8–83.3%) | 26.2 / 70.4 | 4,089,308 (57.2%) | 155,964 (91.5%) | $7.94 | $14.61 | $3.97 |
| Step 3 (novel) | 187/195 | 95.9% (92.1–97.9%) | 26.4 / 76.8 | 8,181,957 (58.1%) | 402,775 (92.7%) | $17.04 | $30.59 | $8.52 |
| All UCLA (Steps 1-3) | 337/375 | 89.9% (86.4–92.5%) | 25.7 / 72.8 | 15,136,364 (56.3%) | 703,866 (92.3%) | $31.67 | $55.97 | $15.84 |
| All 425 tasks (1,275 runs) | 1204/1275 | 94.4% (93.0–95.6%) | 23.3 / 56.0 | 46,016,209 (52.6%) | 2,181,772 (93.0%) | $101.74 | $170.78 | $50.87 |

- **Tool-protocol & grader integrity across all 1,275 runs:** `0` unrecognized actions, `6` round limits, `0` grader exceptions.
- **Total turns:** `3,560` across 1,275 runs (`2.79` turns/case). API-equivalent cost at Google Gemini API / OpenRouter standard rates (`$3.00 / $0.15 / $15.00` per 1M): **`$101.74`** (`$0.0798`/case; `$0.00` billed).
- **Paired learn-from-mistakes replication (`ucla-memory-v1`):** see [memory_study_neon_medium.md](memory_study_neon_medium.md) (`224/249` → `225/249`, `+0.4 pp`, 95% CI `-3.7` to `+5.1`).
