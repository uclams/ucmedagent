# Memory on held-out UCLA tasks

Paired prospective evaluation of cross-task lessons learned from prior failures. All held-out runs were independently regraded.

[Frozen protocol](../../paper/memory_protocol.md) · [Matched outcomes](memory_pairs.csv)

Training used 42 tasks on 34 target patients. Evaluation used 83 tasks on 69 other target patients, three repetitions per arm.

| Model | Cohort | Without memory | With memory | Difference (95% paired interval), pp | Improved / worsened |
|---|---|---:|---:|---:|---:|
| Sol 6.2 medium | All held-out tasks | 181/249 | 200/249 | +7.6 (-0.8 to +16.2) | 32 / 13 |
| Sol 6.2 medium | Step 1 | 41/60 | 40/60 | -1.7 (-23.8 to +9.3) | 4 / 5 |
| Sol 6.2 medium | Step 2 | 38/60 | 46/60 | +13.3 (-3.2 to +33.3) | 10 / 2 |
| Sol 6.2 medium | Step 3 | 102/129 | 114/129 | +9.3 (-2.4 to +21.7) | 18 / 6 |
| Astra 6.2 medium | All held-out tasks | 178/249 | 195/249 | +6.8 (-4.6 to +17.8) | 43 / 26 |
| Astra 6.2 medium | Step 1 | 38/60 | 43/60 | +8.3 (-23.8 to +28.0) | 12 / 7 |
| Astra 6.2 medium | Step 2 | 38/60 | 42/60 | +6.7 (-20.6 to +35.0) | 13 / 9 |
| Astra 6.2 medium | Step 3 | 102/129 | 110/129 | +6.2 (-6.3 to +18.6) | 18 / 10 |

Intervals resample target patients with both arms and all repetitions together. Step-specific results are descriptive.
Strict pass rates measure agreement with the frozen answer key. Results apply to these models, effort settings, tasks and frozen lessons.

| Model | Lessons | Arm | Median end-to-end seconds | Input tokens | Output tokens | API-equivalent USD | Grader exceptions |
|---|---:|---|---:|---:|---:|---:|---:|
| Sol 6.2 medium | 0 | baseline | 8.1 | 8,432,968 | 35,174 | 4.02 | 0 |
| Sol 6.2 medium | 15 | memory | 8.5 | 10,215,742 | 34,498 | 4.95 | 0 |
| Sol 6.2 medium | 15 | lesson generation | — | 145,599 | 1,173 | 0.20 | — |
| Astra 6.2 medium | 0 | baseline | 13.1 | 8,723,652 | 29,560 | 15.37 | 0 |
| Astra 6.2 medium | 14 | memory | 14.9 | 11,384,368 | 31,317 | 21.29 | 0 |
| Astra 6.2 medium | 14 | lesson generation | — | 135,216 | 695 | 0.92 | — |

All model calls used the existing Codex subscription. Estimated API costs use recorded token and cache counts.
Verification covered 996 held-out trajectories. The two banks were frozen before evaluation. Human ratings were excluded from training and scoring.

- Sol 6.2 medium had 0 interrupted evaluation attempts, additional API equivalent USD 0.0000.
- Astra 6.2 medium had 0 interrupted evaluation attempts, additional API equivalent USD 0.0000.
