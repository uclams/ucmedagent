# MedAgentBench-UCLA — One-command workflow shortcuts
# Run `make help` to see all available commands.

PY := .venv/bin/python
DB ?= postgresql://mab:mab@localhost:5433/mab
FHIR ?= http://localhost:8080/fhir/

.PHONY: help doctor status test validate validate-all analyze reference-runs web-sync web-sync-full web-prune dump-grades dev build lint inspect

help: ## Show all workflow commands
	@awk 'BEGIN {FS = ":.*##"; printf "\nMedAgentBench-UCLA Pipeline Commands\n\n"} /^[a-zA-Z_-]+:.*?##/ { printf "  \033[1;34m%-18s\033[0m %s\n", $$1, $$2 } END { printf "\n" }' $(MAKEFILE_LIST)

doctor: ## Check local FHIR server, Postgres, refsol, synthetic cohort, and env files
	$(PY) scripts/mab.py doctor --db "$(DB)" --fhir "$(FHIR)"

status: ## Print plain-English executive summary of benchmark results, safety findings, and grading progress
	$(PY) scripts/mab.py status --db "$(DB)"

test: ## Run free offline + local-FHIR pytest test suite ($0 API cost)
	$(PY) -m pytest -v

validate: ## Validate all 125 UCLA tasks (gold passes, perturbations fail) against local FHIR
	$(PY) scripts/validate_tasks.py ucla/tasks/ucla_tasks_v1.json --new

validate-all: ## Validate all 425 tasks (300 original + 125 UCLA) against local FHIR
	$(PY) scripts/validate_tasks.py ucla/tasks/combined_340.json

reference-runs: ## Rebuild grader-expected reference trajectories (outputs/runs/reference.jsonl)
	$(PY) scripts/reference_runs.py

analyze: export STUDY_CUTOFF := $(shell date +%s)
analyze: ## Recompute metrics, figures, facts.json, methods_facts.md, and PowerPoint deck
	$(PY) -m scripts.study_results
	$(PY) scripts/metrics.py
	$(PY) scripts/robustness.py
	$(PY) -m scripts.study_synthesis
	$(PY) -m scripts.paper_visuals
	$(PY) scripts/figures.py
	$(PY) scripts/facts.py
	$(PY) scripts/paper_results.py
	node slides/build_deck.js

web-sync: ## Fast reload of models, tasks, cohort, and runs into webapp Postgres (--skip-charts; keeps runs from other machines)
	DATABASE_URL="$(DB)" $(PY) scripts/export_web.py --skip-charts

web-sync-full: ## Full reload including FHIR patient chart snapshots into webapp Postgres
	DATABASE_URL="$(DB)" $(PY) scripts/export_web.py

web-prune: ## Delete runs whose source file is gone (CASCADES to their harm ratings and manual grades: run dump-grades first)
	DATABASE_URL="$(DB)" $(PY) scripts/export_web.py --skip-charts --prune-sources

dump-grades: ## Export manual grades + harm ratings from Postgres to data/ and recompute metrics
	DATABASE_URL="$(DB)" $(PY) scripts/export_web.py --dump-manual-grades data/manual_grades.csv
	DATABASE_URL="$(DB)" $(PY) scripts/export_web.py --dump-harm-ratings data/harm_ratings.csv
	$(MAKE) analyze

inspect: ## Inspect one task and all model runs (usage: make inspect ID=task14_v01)
	$(PY) scripts/mab.py inspect "$(ID)" --fhir "$(FHIR)"

dev: ## Start the clinical workstation webapp on http://localhost:3000
	cd webapp && pnpm dev

build: ## Lint and production-build the webapp
	cd webapp && pnpm lint && pnpm build

lint: ## Run ESLint on the webapp
	cd webapp && pnpm lint

.PHONY: free-scheduler
free-scheduler: ## Install or restart the local macOS free-model scheduler
	$(PY) scripts/install_free_scheduler.py
