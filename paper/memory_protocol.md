# UCLA cross-task memory experiment

Protocol fixed on November 29, 2026, before generating held-out responses. The existing UCLA results supplied training failures. The team has previously examined aggregate results for this task set, so this is a prospective replay on familiar benchmark tasks.

| Design choice | Specification |
|---|---|
| Primary configuration | GPT-6.2 Sol, medium reasoning, Codex subscription |
| Replication | GPT-6.2 Astra under the same settings, with its own training failures and lessons |
| Unit of assignment | Target patient. All tasks and repetitions for one target patient stay on the same side of the split. |
| Dataset | All 125 frozen UCLA tasks, covering 103 target patients. The 300 Stanford-original tasks are outside this experiment. |
| Training | 42 tasks on 34 patients, comprising 10 Step 1, 10 Step 2 and 22 Step 3 cases. |
| Held out | 83 tasks on 69 patients, comprising 20 Step 1, 20 Step 2 and 43 Step 3 cases. Every step and task-type combination has training and held-out cases. |
| Assignment rule | Fixed seed 20261129, one third of target patients assigned to training. Balance the step and task-type counts using only dataset metadata. The exact assignments are in the [manifest](../ucla/experiments/ucla-memory-v1.json). |
| Lesson selection | In a seeded task order, use up to five distinct failed training tasks per task type and model. For each, select the earliest archived repetition with a strict failure. Exclude infrastructure failures and grader exceptions from teaching examples. |
| Lesson construction | The same model receives the training instruction, its actions and final response, and the verified reference answer and orders. It generates one short general instruction. Two attempts are allowed to produce a conforming lesson, followed by omission if both fail. The bank deduplicates identical text in task-ID order. |
| Treatment | Append the full frozen model-specific bank to the ordinary system instructions on every memory run. Hold the user prompt, chart, tools, grader, eight-round limit, reasoning effort and access path constant. Every run starts in a fresh ephemeral session. |
| Comparison | Three **new** repetitions in each arm for every held-out task and model. Task/repetition/model blocks and the two arms within each block use a seeded shuffled order. This gives 249 paired repetitions per model and 996 new evaluations overall. |
| Primary outcome | Difference in strict pass rate, in percentage points, on all held-out repetitions for Sol. Astra is a replication. Give both rates, improved and worsened pair counts, and a 95% paired bootstrap interval resampling target patients with all their tasks, repetitions and both arms together (10,000 draws, seed 20261129). Step-specific results are descriptive. |
| Other measures | Time per case, token usage, bank-generation overhead and API-equivalent cost. Preserve genuine model failures, round limits and strict grader exceptions. Retry infrastructure interruptions under the identical frozen condition, retain those attempts separately, and publish complete paired denominators. |
| Interpretation | Measures the effect of these particular lesson banks and includes their added prompt tokens. The baseline agent and UCLA tasks differ from Chen et al. Answers are graded by the frozen benchmark key. Human clinical acceptability is a separate outcome. |

This adapts the failure-to-lesson method in [Chen et al., sections 2.3 and 3.2](https://psb.stanford.edu/psb-online/proceedings/psb26/chen_eric.pdf). Shiker's ratings and held-out answer keys are excluded from lesson generation. Case evidence and generated trajectories stay in the restricted local archive. The research report publishes scores and bank fingerprints.

From the study checkout:

~~~sh
.venv/bin/python -m scripts.memory_experiment plan
.venv/bin/python -m scripts.memory_experiment learn --workers 6
.venv/bin/python -m scripts.memory_experiment run --workers 8
.venv/bin/python -m scripts.memory_results
~~~

Regrading uses the frozen banks, saved trajectories and local FHIR service. The analysis writes the [results table](../outputs/metrics/memory_study.md) and [matched scores](../outputs/metrics/memory_pairs.csv) after verifying every planned trajectory.
