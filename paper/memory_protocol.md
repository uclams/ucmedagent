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

## Llama and Gemma replication

The November 29 planning estimate uses the same 83 held-out tasks and three fresh repetitions per condition. Each model would get 249 runs without lessons and 249 with its own frozen lessons. Existing failures on the 42 training tasks supply the examples for lesson writing.

| OpenRouter configuration | Actual charge for the 249 archived baseline runs on these tasks | Training examples eligible for lessons | Estimated charge for both fresh arms and lesson writing |
|---|---:|---:|---:|
| Llama 3.3 70B Instruct | $0.564 | 28 | $1.33 |
| Gemma 4 26B A4B | $0.220 | 30 | $0.51 |

The estimate doubles each observed baseline bill, then adds lesson writing and one copy of the lesson bank per model request in the memory arm. It uses the archived 587 Llama and 602 Gemma requests per arm, the median 221-character lesson from the completed experiments, and the study’s observed OpenRouter rates for the additional tokens. Provider routing, lesson length and the number of tool calls can change the bill.

Both arms use the archived OpenRouter model IDs at temperature zero, with identical routing price limits per model and the original case prompt and tool loop. The memory arm receives its own model’s lessons in a system message. A durable ledger records charges for lesson writing, evaluations and retries against a combined $5 ceiling. Both model-specific bank fingerprints are written before either model sees a held-out case. The seed fixes the order of paired submissions. OpenRouter chooses an eligible provider for each request.

The [replication report](../outputs/metrics/memory_study_openrouter.md) gives observed scores and actual charges. Run `.venv/bin/python -m scripts.memory_openrouter report` to verify the saved pairs again with the local FHIR server. The `all` command resumes missing work using the private billing ledger and frozen banks.

**Review scope.** Both arms use automatic reference grading and an independent automated regrade. Store these repetitions in a separate experiment directory under `outputs/raw/` and publish the experiment scores through the memory report. Keep the trajectories out of the baseline run imports and the hosted grading and harm-review queues. This adds zero assignments for Shiker or the other reviewers.
