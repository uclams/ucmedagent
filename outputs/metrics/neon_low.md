# Gemini 4 Neon Low (`agy` CLI) — Complete 425-Task Benchmark Coverage

Complete 3-repetition baseline evaluation of `gemini-4-neon-low` via Antigravity CLI (`agy` 1.5.20, zero-tool custom agent, `useG1Credits: false`, `$0` billed) across all **425** MedAgentBench tasks (**1,275** baseline runs).

| Cohort | Passed / Total | Pass Rate (95% Wilson CI) | Median / p95 s | Input Tokens (Cache %) | Output Tokens (Thinking %) | Est. API USD (Cached) | Est. API USD (Uncached) | Est. Batch/Flex |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Stanford (original) | 823/900 | 91.4% (89.4–93.1%) | 20.8 / 49.2 | 26,849,624 (47.2%) | 678,774 (87.5%) | $54.63 | $90.73 | $27.31 |
| Step 1 (new_patient) | 78/90 | 86.7% (78.1–92.2%) | 22.9 / 84.7 | 2,526,011 (47.1%) | 64,944 (83.9%) | $5.16 | $8.55 | $2.58 |
| Step 2 (reworded) | 69/90 | 76.7% (66.9–84.2%) | 25.9 / 97.3 | 3,236,246 (53.1%) | 72,278 (83.6%) | $5.89 | $10.79 | $2.95 |
| Step 3 (novel) | 178/195 | 91.3% (86.5–94.5%) | 26.3 / 82.4 | 6,117,614 (50.9%) | 211,486 (88.9%) | $12.65 | $21.53 | $6.32 |
| All UCLA (Steps 1-3) | 325/375 | 86.7% (82.9–89.7%) | 25.5 / 88.6 | 11,879,871 (50.7%) | 348,708 (86.9%) | $23.71 | $40.87 | $11.85 |
| All 425 tasks (1,275 runs) | 1148/1275 | 90.0% (88.3–91.6%) | 21.9 / 61.8 | 38,729,495 (48.3%) | 1,027,482 (87.3%) | $78.33 | $131.60 | $39.17 |

- **Look-ups vs Actions:** Look-ups **669/672 (99.6%)**; Actions **479/603 (79.4%)**.
- **3-run consistency (425 tasks):** **364/425 (85.6%)** passed all 3 runs; **400/425 (94.1%)** passed ≥1 run.
- **Drug contraindications (`task26`):** attempted **5/30** contraindicated orders (withheld `25/30` strict); attempted **12/12** indicated controls.
- **Protocol integrity:** `0` unrecognized actions, `1` round limits, `0` grader exceptions across `3,162` turns (`2.48` turns/case).

## Three-Way Reasoning Effort Curve (1,095 Matched Original + Step 3 Runs)

| Effort | Matched Passes / 1,095 | Accuracy | Median s | Thinking % | Est. API USD (Cached) |
|---|---:|---:|---:|---:|---:|
| **Low** (`gemini-4-neon-low`) | 1001/1,095 | **91.4%** | 21.7 s | 87.8% | $67.28 |
| **Medium** (`gemini-4-neon-medium`) | 1054/1,095 | **96.3%** | 23.0 s | 93.1% | $87.11 |
| **Extra-High** (`gemini-4-neon-xhigh`) | 993/1,095 | **90.7%** | 90.0 s | 98.2% | $271.09 |
