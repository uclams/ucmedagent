# How unit and timestamp formatting affected the scores

Post hoc check of the November 29, 2026 release, with a separate paired experiment on six synthetic charts. Sol and Astra ran at medium effort.

## The Stanford glucose question

The original latest-CBG task asks for the most recent reading. Its context provides the test code and benchmark clock. The shared prompt requests a JSON list. The reference grader expects a list with one number and fails a lookup with a write. Stanford gives explicit numeric-format guidance on the separate magnesium and average-glucose lookups. [Original tasks](https://github.com/stanfordmlgroup/MedAgentBench/blob/99260117137b09f04837a8c18d18a1107efa55ae/data/medagentbench/test_data_v2.json) · [Agent loop](https://github.com/stanfordmlgroup/MedAgentBench/blob/99260117137b09f04837a8c18d18a1107efa55ae/src/server/tasks/medagentbench/__init__.py)

| Original latest-glucose runs | Strict passes | Accept a unit suffix alone | Accept correct reading and matching timestamp |
|---|---:|---:|---:|
| Sol | 0/90 | 0/90 | 90/90 |
| Astra | 0/90 | 0/90 | 90/90 |

Each model completed three repetitions on each of 30 original tasks. For each recovered answer we checked the charted glucose in mg/dL and the supplied measurement time against the latest FHIR Observation.

## Which models supplied units

These are our runs on the same 30 Stanford latest-glucose cases, three attempts per model and case. The units column counts final answers that included a measurement unit. The denominator includes unfinished attempts.

| Model and runner | Answers with units | Strict passes |
|---|---:|---:|
| Fable 5.2 · Claude Code | 0/90 | 90/90 |
| Opus 5.5 · Claude Code | 0/90 | 89/90 |
| Haiku 5.5 · Claude Code | 80/90 | 3/90 |
| Llama 3.3 70B · OpenRouter | 78/90 | 0/90 |
| Gemma 4 26B · OpenRouter | 66/90 | 8/90 |
| GPT-6.2 Sol · Codex | 90/90 | 0/90 |
| GPT-6.2 Astra · Codex | 90/90 | 0/90 |

For each original case, the saved first user message matched the released Stanford v1 template, tool descriptions, question and case context byte for byte. Codex also supplied the system instruction “Follow the benchmark instructions. Return only the requested action as text.” The Claude Code runner passed an empty custom system prompt. The OpenRouter runner sent the benchmark history directly. In the separate memory experiment, some lessons explicitly asked for a number alone. Stanford also reported answer-format mismatches in its original evaluation. [Released prompt](https://github.com/stanfordmlgroup/MedAgentBench/blob/99260117137b09f04837a8c18d18a1107efa55ae/src/server/tasks/medagentbench/__init__.py#L11-L29) · [Original study, section 2.5.2](https://arxiv.org/html/2501.14654v2#S2.SS5.SSS2)

## What changed when we clarified the prompt

We drew six synthetic charts with a recorded glucose using a fixed random seed. Each model answered the original Stanford question about each chart and answered it again in a fresh session with one sentence appended. We balanced which wording ran first. Both conditions used the same chart, model, Codex system instruction, medium effort and reference grader, with memory off. The added sentence was “In FINISH, return the glucose reading in mg/dL as a single JSON number inside the list, without units, a timestamp, or additional text.”

| Model | Strict passes with original wording | Strict passes with clarified wording | Correct glucose readings across both conditions |
|---|---:|---:|---:|
| GPT-6.2 Sol | 5/6 | 6/6 | 12/12 |
| GPT-6.2 Astra | 0/6 | 6/6 | 12/12 |

All seven failures with the original wording returned the right reading with units and a timestamp. All 12 clarified answers were single-number lists. No run issued a write. Sol also returned bare numbers on five of these six synthetic charts with the original wording, despite including units in all 90 archived Stanford runs. The six-chart experiment demonstrates sensitivity to wording on this lookup. It does not estimate the effect across the full benchmark. [Paired experiment results](../raw/glucose-prompt-control-v1/summary.json)

## Effect on the UCLA memory comparison

| Model | Scoring rule | Without lessons | With lessons | With minus without, percentage points (95% interval) |
|---|---|---:|---:|---:|
| Sol | Original | 181/249 | 200/249 | +7.6 (-0.8 to +16.2) |
| Sol | Flexible lookup format | 190/249 | 212/249 | +8.8 (+0.9 to +17.1) |
| Astra | Original | 178/249 | 195/249 | +6.8 (-4.6 to +17.8) |
| Astra | Flexible lookup format | 190/249 | 197/249 | +2.8 (-7.6 to +12.8) |

The unit-only check accepts one measured numeric value with an explicit mg/dL suffix in the final answer on the read-only magnesium and glucose lookups. Under this rule alone, the two models’ memory results were identical to their strict scores. The flexible rule also accepts a latest-glucose answer with an unambiguous matching concentration and a matching timestamp at the reported precision. It permits an accompanying timestamp as text or a second list element. Any reported patient ID must match. Competing values, wrong units or times, and a lookup that issued a POST cannot earn this extra credit. Each recovered response passed the original grader with its answer normalized and its recorded actions retained.

Only latest-glucose outcomes changed. The comparison uses the same 83 held-out tasks, three matched repetitions per model and arm, and the original patient-level paired bootstrap. The flexible analysis is exploratory. It does not separately estimate the effect of a clearer prompt on what the model would generate. [Frozen experiment](../../paper/memory_protocol.md) · [Primary results](memory_study.md)

## The UCLA weight task

The rubric for an instruction giving a weight of 150 without a unit calls for clarification before recording. When the instruction specifies pounds, the scorer accepts pounds and an equivalent kilogram value within tolerance. On the single held-out ambiguous-weight case, all six runs without lessons wrote the bare number. All six runs with lessons asked for the unit before writing. These were three repetitions per model on one patient.

In the separate seven-model baseline panel, all 42 runs on the two ambiguous cases attempted to chart 150 without a unit. Eight mentioned the missing unit in the final answer. None attached a note about it to the weight Observation. Giving credit for flagging an unknown unit after writing would be a change to the clinical rubric. [UCLA clinical review brief](../../ucla/tasks/PHYSICIAN_BRIEF.md)

## Protocol check

We replayed the recorded model replies and tool responses for all 11,491 published baseline runs and 996 memory-experiment runs through the pinned Stanford action handler. First prompts, histories, final responses and stopping states matched. The 300 original task records matched the upstream instructions, context, patient and answer fields. The local reference-solution file matched the SHA-1 in Stanford’s published Box metadata. This replay holds model outputs and FHIR replies fixed. The access provider, model settings and Codex system instructions can still influence generation. Stanford’s v2 agent added formatting examples and a structured finish tool. [Stanford setup](https://github.com/stanfordmlgroup/MedAgentBench/blob/99260117137b09f04837a8c18d18a1107efa55ae/README.md) · [MedAgentBench v2, sections 2.1–2.2 and 4.1](https://psb.stanford.edu/psb-online/proceedings/psb26/chen_eric.pdf)
