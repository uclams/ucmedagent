# Open models on the rad server

`bench.sh` runs Llama 3.3 70B and Gemma 4 26B on the RTX 8000s with llama.cpp. It runs them on the 71 synthetic-patient tasks (all 65 of Step 3 and the 6 synthetic Step 1 tasks), three times each. Everything runs on the server and listens only on 127.0.0.1:

| Piece | Where | Notes |
|---|---|---|
| Llama 3.3 70B, Q8_0 | 2 idle GPUs among 0–4, port 18081 | 4 parallel slots × 16k tokens, 8-bit KV cache |
| Gemma 4 26B A4B, Q8_0 | 1 idle GPU among 0–4, port 18082 | same settings |
| FHIR server | port 18090 | HAPI 7.6.0 with the MedAgentBench image's config (`fhir/application.yaml`); holds only the 98 synthetic patients |
| Runner | `scripts/run.py --no-grade` | the same prompts, URLs and 8-round loop as every other run |

## Run it (VS Code on Windows, Remote-SSH to the server)

1. Connect VS Code to `msanfilippo@redlradadm14958.ad.medctr.ucla.edu` and open a terminal.
2. Get the code. The first time, run `git clone https://github.com/uclams/ucmedagent.git ~/ucmedagent`. After that, run `cd ~/ucmedagent && git pull`.
3. Start a session that survives a dropped connection: `tmux new -s mab`. Reattach later with `tmux attach -t mab`.
4. Check the machine with `scripts/rad/bench.sh doctor`. It reports idle GPUs, ports, the container runtime for FHIR, Python and free disk (the models need about 110 GB).
5. Run everything with `scripts/rad/bench.sh all`. It does these steps:
   - Python environment.
   - Upstream benchmark at the pinned commit.
   - A fresh llama.cpp build in `~/mab-bench/llama.cpp`. `~/llama.cpp` is not touched.
   - FHIR server.
   - Model downloads.
   - Both models: in parallel with 3+ idle GPUs, one after the other with 2, Gemma only with 1.

   When it finishes, it stops the model servers.
6. Send the results back with `scripts/rad/bench.sh push-results`. This commits only the two run files to the `rad-results` branch, and it refuses if a file mentions a non-synthetic MRN.
7. On the Mac, run `scripts/rad/pull_results.sh`. It grades the runs (the server has no answer key) and runs `make analyze`.

Other commands: `status`, `logs`, `up llama|gemma`, `run llama|gemma` (rerun to resume), `down [llama|gemma|fhir]`.

Settings you can override with environment variables:

| Variable | Default | What it sets |
|---|---|---|
| `RUNS` | 3 | runs per task |
| `LLAMA_GPUS`, `GEMMA_GPUS` | idle cards | pin GPUs, e.g. `LLAMA_GPUS=2,3`; only 0–4 are accepted |
| `MAB_MODELS` | `~/mab-bench/models` | download folder, for a bigger disk |
| `MAB_LLAMA_SERVER` | the fresh build | use an existing `llama-server` binary |
| `LLAMA_REPO`, `LLAMA_QUANT`, `GEMMA_REPO`, `GEMMA_QUANT` | see `bench.sh` | other weights |
| `HF_TOKEN` | not set | needed for gated Hugging Face repos |
| `MAB_FHIR_RUNTIME` | detected | `docker`, `podman`, `apptainer` or `singularity` |

## How it stays comparable and safe

- **Same prompts and records.** Prompts, stored URLs and grading use `http://localhost:8080/fhir/` as in every other run. The runner sends the actual requests to port 18090 (`FHIR_FETCH_BASE`), and it rewrites the server's own address in responses and errors back to the study address. Port 8080 on this server belongs to another program and is never contacted.
- **Same FHIR answers.** Every GET that the reference runs and all models sent on these tasks was replayed against the Mac's MedAgentBench image and against this server: 485 of 488 distinct queries return identical results. The other 3 are lab panels queried with several codes at once (`code=NA,K,CL,…`). They return the same resources in a different order.
- **No Stanford data.** The server never holds Stanford patient records; the Stanford tasks are not run here.
- **Grading on the Mac.** The answer key (`refsol.py`) stays on the Mac and is not copied to the server.
- **Cost.** It is estimated at the average rate OpenRouter billed for the same models (`price_per_mtok` in `ucla/models.json`). The site labels it "Local GPU · est. cost".
- **Other users' processes are never touched.** Processes are tracked by PID files in `~/mab-bench/run`, and GPUs 5–9 (HTCondor) are refused.
- **Separate rows.** These are 8-bit weights served locally, not the models OpenRouter served, so they are reported as their own rows ("Llama 3.3 70B (8-bit, local)", "Gemma 4 26B (8-bit, local)").
