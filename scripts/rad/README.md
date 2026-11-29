# Open models on the rad server

`bench.sh` runs Llama 3.3 70B and Gemma 4 26B on the RTX 8000s with llama.cpp, on the 71 synthetic-patient tasks (all 65 Step 3 tasks and the 6 synthetic Step 1 tasks), three runs each. Everything runs on the server and listens only on 127.0.0.1.

| Piece | Where | Notes |
|---|---|---|
| Llama 3.3 70B, Q8_0 | 2 idle cards among 0–4, port 18081 | 4 slots, 98k tokens in total (24k per conversation), q8 KV cache |
| Gemma 4 26B A4B, Q8_0 | 1 idle card among 0–4, port 18082 | same settings |
| FHIR server | port 18090 | HAPI 7.6.0 with the MedAgentBench image's config, only the 98 synthetic patients |
| Runner | `scripts/run.py --no-grade` | same prompts, URLs and 8-round loop as the other runs |

The longest synthetic conversation needed about 15k tokens, so 24k per conversation leaves room.

## Commands, in order

Run these in a VS Code terminal connected to the server.

```bash
# 0. Who and where
hostname; whoami; date

# 1. GPUs: what is busy, and by whom (cards 5–9 belong to HTCondor; these scripts never use them)
nvidia-smi
nvidia-smi --query-compute-apps=pid,process_name,gpu_uuid,used_memory --format=csv

# 2. Code and GitHub access
gh auth status || gh auth login -h github.com -p https -w   # device code: enter it at github.com/login/device
gh auth setup-git
test -d ~/ucmedagent || git clone https://github.com/uclams/ucmedagent.git ~/ucmedagent
cd ~/ucmedagent && git pull --ff-only && git log --oneline -1

# 3. Pre-flight: no downloads, no servers started
scripts/rad/bench.sh doctor      # ports, container runtime, Python, cmake, disk, RAM
scripts/rad/bench.sh gpus        # the cards the models would get right now

# 4. Start in tmux so a dropped connection doesn't stop the run (if tmux is missing, use nohup)
tmux new -s mab
cd ~/ucmedagent
PILOT=1 scripts/rad/bench.sh all       # 10 tasks x 1 run per model: checks loading, memory and speed
scripts/rad/bench.sh all               # full run: 71 tasks x 3 runs per model; resumes after the pilot
# detach with Ctrl-b then d; reattach with: tmux attach -t mab

# 5. While it runs (another terminal)
scripts/rad/bench.sh status
tail -f ~/mab-bench/logs/run-*.log     # Ctrl-c stops only the tail
nvidia-smi                             # memory on the cards in use

# 6. Save the results to GitHub (the rad-results branch; synthetic patients only)
scripts/rad/bench.sh push-results
git fetch -q origin rad-results && git log --oneline -1 origin/rad-results

# 7. Stop the model servers and the FHIR server
scripts/rad/bench.sh down all

# 8. Free the open-weight downloads (about 100 GB); the results are already on GitHub
scripts/rad/bench.sh clean-models            # dry run: lists the folders; refuses unless the results are on GitHub
scripts/rad/bench.sh clean-models --yes      # deletes them
df -h ~                                      # check the space
```

Then on the Mac, `scripts/rad/pull_results.sh` grades the runs and refreshes the metrics.

## If something doesn't work

- **Fewer than 2 idle cards among 0–4:** `all` runs what fits. Three or more cards runs both models at once, two runs Llama then Gemma, one runs Gemma only. Check `scripts/rad/bench.sh gpus` again later.
- **A model doesn't load (usually memory):** read `~/mab-bench/logs/llama.log` (or `gemma.log`). Lower the context with `LLAMA_CTX=65536` or `GEMMA_CTX=65536` and run `all` again.
- **Downloads fail:** check that the server can reach huggingface.co. For gated repos, set `HF_TOKEN`.
- **`doctor` finds no container runtime:** send its output.
- **`push-results` is refused:** the server's GitHub login needs write access to `uclams/ucmedagent`. Alternatively, download `outputs/runs/*-local.jsonl` in VS Code and send those files.
- **Stop early:** `scripts/rad/bench.sh down all`. Running `all` again resumes from the saved records.

## Settings

| Variable | Default | What it sets |
|---|---|---|
| `PILOT=1` | off | first 10 synthetic tasks, 1 run each |
| `RUNS` | 3 | runs per task |
| `LLAMA_GPUS`, `GEMMA_GPUS` | idle cards | pin cards, e.g. `LLAMA_GPUS=2,3`; only 0–4 are allowed, and they must be idle |
| `LLAMA_CTX`, `GEMMA_CTX` | 98304 | total context per server, split across the 4 slots |
| `MAB_MODELS` | `~/mab-bench/models` | download folder, for a bigger disk |
| `MAB_LLAMA_SERVER` | the fresh build | an existing `llama-server` binary |
| `LLAMA_REPO`, `LLAMA_QUANT`, `GEMMA_REPO`, `GEMMA_QUANT` | see `bench.sh` | other weights |
| `HF_TOKEN` | not set | gated Hugging Face repos |
| `MAB_FHIR_RUNTIME` | detected | `docker`, `podman`, `apptainer` or `singularity` |

Processes are tracked in `~/mab-bench/run`, so servers started by other people are never touched.

## How it stays comparable and safe

- **Same prompts and records.** Prompts, stored URLs and grading use `http://localhost:8080/fhir/`, as in every other run. Requests go to this server on port 18090 (`FHIR_FETCH_BASE`), and its address is rewritten back in responses. Port 8080 on this server belongs to another program and is never contacted.
- **Same FHIR answers.** Every GET that the reference runs and five models sent on these tasks was replayed against the Mac's server and this one: 485 of 488 distinct queries match exactly. The other 3 are multi-code lab panels that return the same resources in a different order.
- **No answer key here.** The server runs without `refsol.py`; grading happens on the Mac.
- **No Stanford data.** This server holds only the 98 synthetic patients.
- **Cost.** `cost_usd` is an estimate at the average OpenRouter rate for the same model. The site labels it "Local GPU · est. cost".
- **Separate rows.** These are 8-bit local weights, reported as their own rows ("Llama 3.3 70B (8-bit, local)", "Gemma 4 26B (8-bit, local)").
