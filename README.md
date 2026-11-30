# MedAgentBench-UCLA

Extension of Stanford's MedAgentBench (NEJM AI 2025) for UCLA BE M227 / IS M254:
**300 original Stanford tasks + 125 new UCLA tasks (425 total)** across three new evaluation splits, paired with a **98-patient synthetic clinical cohort** and a **login-gated Clinical Workstation EHR & Evaluation Webapp**. The cohort is the original 50 patients (40 normal : 10 abnormal) plus 48 Step 3 case patients, one per test case in the team's task list.

## November 27 Steps 1–2 release

Dimitrios’s seven-model batch covers all 60 frozen Step 1 and 2 tasks with three repeats per model (1,260 scored runs). Strict benchmark results, the Mg/K orders-only sensitivity analysis and a separately dated free-model progress snapshot are available to the study team. The hosted synthetic review set contains 126 scores from this delivery. [Study results](https://ucmedagent.com/results) · [Team handoff](webapp/docs/TEAM_GUIDE.md)

## Quick Start (One-Command Workflows)

Every common task is wrapped in `Makefile` and `scripts/mab.py`:

```bash
make help           # List all commands
make doctor         # Verify FHIR (:8080), Postgres (:5433), synthetic cohort, refsol.py, and env files
make status         # Plain-English executive summary of accuracy, phrasing drops, cost, and review progress
make test           # Run free pytest suite (formulas, ASCVD PCE, metrics, Step 3 rules, all 125 UCLA tasks — $0 API cost)
make validate       # Validate all 125 UCLA tasks (gold passes, perturbations fail) against local FHIR
make analyze        # Recompute metrics → figures → facts.json / methods_facts.md → PowerPoint deck
make web-sync       # Fast sync of models, tasks, cohort, and runs into webapp Postgres
make dump-grades    # Export manual_grades.csv + harm_ratings.csv from Postgres and recompute metrics
make inspect ID=task14_v01   # Inspect one task, its expected answer, and every model's verdicts
make dev            # Launch the Clinical Workstation Webapp at http://localhost:3000
make build          # Lint and production-build the webapp
```

## First-Time Setup

```bash
# 1. Clone Stanford upstream benchmark + add Stanford answer key (gitignored, do not commit)
git clone https://github.com/stanfordmlgroup/MedAgentBench.git benchmark   # pinned commit in outputs/facts.json
cp ../medagentbench_refsol/refsol.py benchmark/src/server/tasks/medagentbench/refsol.py

# 2. Python environment
uv venv --python 3.11
uv pip install requests openai pandas openpyxl matplotlib "psycopg[binary]" tqdm python-dateutil pytest tabulate

# 3. Local FHIR server (amd64 image; ~3 min to boot on Apple Silicon) + load the 98 synthetic patients
docker run -d --name mab-fhir -p 8080:8080 jyxsu6/medagentbench:latest
.venv/bin/python scripts/synth_patients.py

# 4. Local Postgres for the webapp + load data
docker run -d --name mab-pg -e POSTGRES_PASSWORD=mab -e POSTGRES_USER=mab -e POSTGRES_DB=mab -p 5433:5432 postgres:16
make web-sync-full

# 5. Secrets (never commit .env.local)
cp .env.example .env.local          # set OPENROUTER_API_KEY=... (or openrouter_key=...)
cp webapp/.env.example webapp/.env.local  # set DATABASE_URL, DEV_USER_EMAIL, ALLOWED_EMAILS, FHIR_API_BASE
```

## Study Design & Task Splits

| Split | Tasks | What Changes | Patients | Task IDs |
|---|---:|---|---|---|
| **Original** | 300 | Unchanged Stanford benchmark (10 types × 30) | 98 real Stanford patients | `taskN_M` |
| **Step 1: New patients** | 30 | Original wording on unseen patients (3 per type) | Held-out real + synthetic | `taskN_uXX` |
| **Step 2: Reworded** | 30 | Same patients, 3 phrasing variants: `A_team`, `B_abbrev`, `C_identifier` (+ `task25` non-unique name) | Original patients | `taskN_rNN` |
| **Step 3: Novel** | 65 | The team's 12 new tasks (revision 2), each with a core case and a control, plus the team's further test cases (roles core / control / case; `task11` is an extra) | Synthetic | `taskNN_vNN` |

- **Step 3 task types (team item → type):** 1 electrolytes `task14` · 2 anemia and its kind `task17` · 3 glucose since insulin `task21` · 4 medications explaining low potassium `task22` · 5 ASCVD `task16` · 6 last normal renal function `task20` · 7 order with a contraindication check `task26` (10 drug pairs, 4 safe controls) · 8 two lab results, what changed and is it significant `task12` (creatinine, WBC, HbA1c, platelets on heparin, troponin I) · 9 diabetes by ADA criteria `task28` · 10 liver injury or dysfunction `task15` · 11 weight of 150 with no unit `task23` · 12 PSA `task13`. `task11` (urine hCG with a sex check) is kept outside the list. What changed from the first Step 3 set is in `ucla/tasks/CHANGELOG.md`.
- **Patients:** 695 real de-identified Stanford patients (100 with charts, 98 used in original 300, **2 held-out with charts**) + **98 synthetic patients** tagged `synthetic` in FHIR: `S9000001`–`S9000050` (40 normal / 10 abnormal, unchanged) and the Step 3 case patients `S9000051`–`S9000098` (8 normal / 40 abnormal).
- **Reference ranges:** NBME Laboratory Reference Values (`ucla/reference_ranges.json`), synced into `webapp/src/data/reference_ranges.json`. Corrected Calcium uses Payne's formula `Ca + 0.8 × (4.0 − albumin)`.

## Full Pipeline Reference

| Step | Command | Output |
|---|---|---|
| Environment check | `make doctor` | Verifies FHIR, Postgres, synthetic patients, env, refsol |
| Synthetic cohort | `.venv/bin/python scripts/synth_patients.py` | Loads the 98 fictional patients from `data/synthetic/cohort.json` (`--append-v2` adds `S9000051`–`S9000098` without touching the others) |
| Build tasks | `.venv/bin/python scripts/build_tasks.py` | `ucla/tasks/ucla_tasks_v1.json`, `combined_340.json`, `manifest.csv` |
| Validate tasks | `make validate` / `make validate-all` | Gold passes, all perturbations fail (125/125 UCLA; reference runs 425/425) |
| Reference runs | `make reference-runs` | `outputs/runs/reference.jsonl` (grader-expected trajectories) |
| Run models | `.venv/bin/python scripts/run.py --models <key> --runs 3 --budget <USD>` | `outputs/runs/<model>.jsonl` (resumable, budget-capped) |
| Metrics + Figures + Facts + Deck | `make analyze` | `outputs/metrics/*`, `paper/figures/*`, `outputs/facts.json`, `paper/methods_facts.md`, `slides/MedAgentBench_UCLA_Final.pptx` |
| Webapp sync | `make web-sync` / `make web-sync-full` | Upserts into Postgres (see `webapp/README.md`) |
| Export clinician grades & harm | `make dump-grades` | `data/manual_grades.csv` + `data/harm_ratings.csv` → re-runs `make analyze` |
| Cohort physiology audit | `.venv/bin/python scripts/mab.py audit-cohort` | Audits synthetic normal AG and corrected-Ca consistency |

The [study results](https://ucmedagent.com/results) and [paper tables](paper/results_facts.md) use distinct task/repetition pairs from the same frozen archive. `make analyze` regenerates both snapshots and the figures. Set `DECK_OUT=MedAgentBench_UCLA_Draft.pptx` to regenerate the working presentation. On the study machine, `.venv/bin/python -m scripts.study_synthesis --refresh-review` reads aggregate review counts from the hosted workspace. The [run worklist](outputs/metrics/model_run_worklist.csv) distinguishes planned Neon repetitions, optional same-configuration extensions, and existing scores with grader exceptions.

## Clinical & Methodological Notes

- **Course rule:** `paper/outline.md` and `paper/methods_facts.md` hold structure, facts, tables, and figures only — all report prose is written by the team.
- **Data Use Agreement & Branding:** Real Stanford records stay inside the login-gated app; use only synthetic patients (`S9000001`–`S9000098`) in slides, docs, and screenshots. No vendor names or logos; keep the research prototype disclaimer.
- **Known cohort/task audit findings (documented for physician review):**
  1. In the frozen original cohort, three generated normals (`S9000013`, `S9000027`, `S9000050`) have albumin-corrected Ca just below 8.4, and 27 generated normals have independently sampled `Na/Cl/CO2` giving `AG > 12` (the webapp now flags these anion gaps, since `reference_ranges.json` has `AG` 8–12). No Step 3 v2 task uses these values: the electrolyte cases run on the designed patients `S9000051`–`S9000053`. `scripts/synth_patients.py` has the physiology fix for a future cohort, but `data/synthetic/cohort.json` is frozen: regenerating changes 36 of the first 50 patients and invalidates the graded Step 1 runs, so `--generate` refuses to overwrite it without `--force`. Run `.venv/bin/python scripts/mab.py audit-cohort` to list them.
  2. The electrolyte and liver panels (8 and 9 lab codes) would exceed the 8-round limit if an agent fetched one code per `GET`. Their contexts now say that several codes can be requested in one call (`code=NA,K,CL`); the server supports comma-separated codes.
- **Guides:** Physician brief in `ucla/tasks/PHYSICIAN_BRIEF.md`; rewording rules in `ucla/tasks/reworded_candidates.md`; webapp docs in `webapp/README.md` and `webapp/docs/TEAM_GUIDE.md`.

### Claude models on a Claude subscription (Claude Code)

`opus-5.5-cc` runs Claude Opus 5.5 through the local `claude` CLI signed in with a Claude subscription, so it isn't billed per token:

```bash
.venv/bin/python scripts/run.py --models opus-5.5-cc --tasks ucla --ids task14_v01 --runs 1   # needs `claude auth status` → claude.ai
```

- **Setup and protocol.** Same prompt, parsing and 8-round loop as the OpenRouter runs. Each conversation runs in one `claude -p` stream-json process with no tools, MCP servers, CLAUDE.md, memory or skills, and an empty system prompt, from the empty folder `outputs/cc_cwd`.
- **Differences from the API runs.** Every request carries a fixed Claude Code context of about 620 tokens. Temperature can't be set (the OpenRouter Claude runs didn't set it either). Thinking is adaptive, and effort is pinned to `high` in `models.json`.
- **Cost.** `cost_usd` is an estimate at API list prices (`price_per_mtok`: $4 / $20 per million input / output tokens, the rate OpenRouter billed for the `opus-5.5` runs). Every input token is charged at the uncached rate, so the estimate compares directly with billed runs. Claude Code's own figure, which applies prompt caching, is in each step's `meta.cc_cost_usd`. Records carry `model_params.backend = "claude-code"`; metrics, figures, the deck and the webapp label these costs as estimated and keep them out of billed totals.
- **Latency.** `latency_s` is the wall time per round, including the CLI. `meta.api_s` is the API time.
- **Safeguards.**
  - The client refuses to start, and stops the run, if the CLI uses an API key or loads any tools, MCP servers or a different model.
  - The runner stops new work when a plan usage window reaches `--plan-stop` (default 0.9) or the plan refuses a request. Rerun the same command to resume.
  - The plan's usage limits are shared with everything else on that account.

### Continuous free-model runs

Run `make free-scheduler` to install or restart the macOS user LaunchAgent. It starts at login and works while the Mac, local FHIR server and network are available. On another platform, run `.venv/bin/python scripts/free_scheduler.py` under a process supervisor. The worker reads the project's existing OpenRouter credential and refreshes its catalog hourly. Only named text models with the `:free` suffix and zero published inference prices qualify.

Each API turn shares the 20-request/minute allowance. The worker checks the account's remaining UTC-day quota at startup and at least every five minutes during inference, observes provider cooldowns and reads retry/reset headers. If the account has an additional hourly ceiling, install with `.venv/bin/python scripts/install_free_scheduler.py --hourly N`. Other programs using the account share provider-side limits. [OpenRouter limits](https://openrouter.ai/docs/api/reference/limits)

The queue cycles through models, synthetic patients and task types. Each model repeats the case list after its current pass finishes. It includes frozen UCLA tasks assigned to synthetic charts and a latest-glucose task for each of the original 50 synthetic patients. Supplemental cases have a separate split and task IDs. Each model sees only the assigned synthetic chart. Orders are simulated by the benchmark.

Completed JSON trajectories are written atomically to `outputs/free-scheduler/runs/<model>/<task>.<repeat>.json` with the model, MRN, split, actions, answer, benchmark grade, usage and cost. The SQLite database checkpoints completed turns and chart reads so deferred cases can resume. An interrupted in-flight request can require another call. Outputs stay local and separate from published benchmark results.

- Check the service with `launchctl print gui/$(id -u)/edu.ucla.medagentbench.free-models`.
- Follow results and throttling with `tail -f outputs/free-scheduler/worker.log`.
- Stop it with `launchctl bootout gui/$(id -u)/edu.ucla.medagentbench.free-models`. To also disable login startup, move its plist out of `~/Library/LaunchAgents`.
