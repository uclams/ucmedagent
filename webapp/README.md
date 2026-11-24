# MedAgentBench Research Chart (webapp)

A login-gated viewer for the UCLA MedAgentBench extension (team how-to: [docs/TEAM_GUIDE.md](docs/TEAM_GUIDE.md)). It covers:

- results and leaderboards
- agent trajectories, step by step
- a clinical-workstation-style chart of each test-EHR patient, with replay of what an agent read and ordered
- data coverage on the test server
- harm rating of failures
- CSV/JSON import and export of tasks and results

> Research prototype for MedAgentBench evaluation. Not affiliated with UCLA Health or Epic Systems. De-identified data
> under the study DUA. The UI does not use any vendor names, logos or product names.

## Stack

- **App:** Next.js 15 (App Router, server components) and Tailwind 4. The hosted workspace runs on Vercel. OpenNext supports an alternate Cloudflare Workers deployment.
- **Auth:** **Cloudflare Access** (Zero Trust) sits in front of the whole hostname and sends each user a one-time PIN by email. As a second check, `src/middleware.ts` verifies the `Cf-Access-Jwt-Assertion` JWT:
  - signature, against the team JWKS
  - issuer
  - audience, which must equal `CF_ACCESS_AUD`
  - then the email in the token, against `ALLOWED_EMAILS`

  Failures get HTTP 401. The verified email is the identity used for harm ratings and uploads.
- **Data:** Postgres.
  - The hosted workspace uses the Supabase transaction pooler. The alternate Cloudflare Workers deployment uses Hyperdrive.
  - Local development uses Docker Postgres.
  - The data is loaded by `../scripts/export_web.py`.

## Local development

```bash
# 1. Postgres
docker run -d --name mab-pg -e POSTGRES_PASSWORD=mab -e POSTGRES_USER=mab -e POSTGRES_DB=mab -p 5433:5432 postgres:16

# 2. Load data (FHIR server on :8080 must be running for chart snapshots)
cd .. && DATABASE_URL=postgresql://mab:mab@localhost:5433/mab .venv/bin/python scripts/export_web.py
#    fast reload of tasks/runs only:   ... scripts/export_web.py --skip-charts
#    specific run files:               ... scripts/export_web.py --runs outputs/runs/haiku-5.5.jsonl --skip-charts

# 3. App
cd webapp && cp .env.example .env.local   # set DEV_USER_EMAIL to an allowlisted address
pnpm install && pnpm dev                   # http://localhost:3000
```

`DEV_USER_EMAIL` stands in for Cloudflare Access during local development. **It is ignored whenever
`NODE_ENV=production`**, which covers `next start`, `wrangler dev` and deployed Workers. Without a valid Access token every page and
API route returns 401.

`pnpm preview` builds the Worker and runs it locally in workerd, using the local Hyperdrive connection string from `wrangler.jsonc`.

## Environment

| Variable | Where | Purpose |
|---|---|---|
| `ALLOWED_EMAILS` | Vercel / wrangler `vars` / `.env.local` | Comma-separated, case-insensitive allowlist. Currently sarahwu26@g.ucla.edu, sanfilippomike@g.ucla.edu, snair23@g.ucla.edu, DStefan@mednet.ucla.edu. Keep it in sync with the Access policy. |
| `CF_ACCESS_TEAM` | Vercel / wrangler `vars` | Zero Trust team name, as in `<team>.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Vercel / `wrangler secret put CF_ACCESS_AUD` | The "Application Audience (AUD) Tag" of the Access application |
| `HYPERDRIVE` | wrangler `hyperdrive` binding | Postgres connection, pooled by Cloudflare |
| `DATABASE_URL` | Vercel / `.env.local` | Server-only Postgres URL used when no Hyperdrive binding is present |
| `DATABASE_CA_CERT` | Vercel | Supabase CA certificate in PEM format for Postgres TLS verification |
| `DEV_USER_EMAIL` | `.env.local` only | Local stand-in for Access (ignored in production) |
| `FHIR_API_BASE` | `.env.local` only | Enables **local mode** for synthetic edits: write `data/synthetic/cohort.json` and reload the patient into FHIR. Leave unset on Workers. |

## Hosted study workspace

`https://ucmedagent.com` uses Cloudflare DNS and Access in front of the `ucmedagent` Vercel project, with Postgres in the
`ucmedagent` Supabase project. The Cloudflare Access application accepts email PINs for the four study members. Keep the
application allowlist and the Vercel `ALLOWED_EMAILS` setting in sync.

The launch snapshot contains 50 synthetic charts, 34 associated benchmark tasks, and 245 runs with verified synthetic reads.
Set `MAB_DATASET=synthetic` on Vercel to label this benchmark subset in the overview. The application uses a dedicated
Postgres role in the private `medagentbench` schema. Vercel `DATABASE_URL` is the role's transaction-pooler URL without
SSL query parameters. `DATABASE_CA_CERT` contains the Supabase CA PEM used to verify that TLS connection.

Deploy from `webapp/` with `vercel deploy --prod`. Keep `CF_ACCESS_TEAM`, `CF_ACCESS_AUD`, and `ALLOWED_EMAILS` in the
Vercel Production environment. The Cloudflare certificate-validation exception is limited to
`/.well-known/acme-challenge/*`, which Vercel uses to renew the origin certificate.

## Alternate Cloudflare Workers deployment

Use a separate hostname in `wrangler.jsonc` for this deployment while Vercel serves `ucmedagent.com`.

1. **DNS.** The alternate hostname must be in an active zone in the Cloudflare account. The custom domain in `wrangler.jsonc`
   creates the DNS record and certificate on the first deploy.
2. **Postgres host.** Use a Postgres database approved for the study data. The full snapshot is about 320 MB including
   indexes. Once cloud hosting is approved for the snapshot, load it from a machine that can reach both the FHIR server
   and the database using `DATABASE_URL='postgresql://…?sslmode=require' .venv/bin/python scripts/export_web.py`.
3. **Hyperdrive.** Run `pnpm wrangler hyperdrive create mab-db --connection-string='postgresql://…'` and put the returned id into
   `wrangler.jsonc` as `hyperdrive[0].id`.
4. **Cloudflare Access.** Zero Trust → Access → Applications → *Add* → Self-hosted.
   - Use the alternate Worker hostname as the application domain. Set the session duration to 24h or shorter.
   - Identity: **One-time PIN**. Other identity providers can be disabled.
   - Policy "Study members", action **Allow**, include **Emails**: the same list as `ALLOWED_EMAILS`. No other rules.
   - Copy the **Application Audience (AUD) Tag**, then run `pnpm wrangler secret put CF_ACCESS_AUD`.
   - Put the team name into `wrangler.jsonc` → `vars.CF_ACCESS_TEAM`.
5. **Deploy.** Run `pnpm run deploy`, which does an OpenNext build followed by `wrangler deploy`. `workers_dev` and preview URLs are disabled,
   so the app is reachable only through the Access-protected hostname.
6. **Check:**
   - In a private window, the alternate hostname should show the Access PIN page.
   - An allowlisted email should get in.
   - Any other email should be refused by Access.
   - A request to `/api/export/tasks.json` without a session should be stopped by Access.

**Adding a person** takes two edits: the Access policy email list, and `ALLOWED_EMAILS` in `wrangler.jsonc` followed by a redeploy.

## Pages

| Route | What it shows |
|---|---|
| `/` | Executive KPI summary + full-evaluation leaderboard (separated cleanly from 10-task pilots & reference runs) by model × split × look-up/action with Wilson 95% CIs, consistency, $/task, and s/task. |
| `/tasks`, `/tasks/[id]` | Task explorer with each full model's pass rate across runs, and task detail (instruction, context, runs) |
| `/runs`, `/runs/[id]`, `/compare` | Trajectory list. The step viewer shows model output → GET/POST/FINISH → FHIR URL → resources returned (resolved against the chart) → message sent back, then the final answer next to the grader's expectation. Two runs can be compared side by side. |
| `/ehr`, `/ehr/[mrn]` | Patient Lists (with quick presets) and Clinical Workstation Chart: Open-Chart Workspace Header with patient switcher and **in-chart Agent Replay selector**, sticky Storyboard with **live BestPractice Advisory (BPA) safety alerts** (pregnancy, anticoagulation, AKI, worsening anemia, abnormal `<24h` labs), **Summary** (Chem-7/BMP & CBC SVG fishbones, live clinical calculators for Corrected Ca / Anion Gap / ASCVD PCE / Cr delta / 72h Hgb / A1c recency, key labs with inline reference range gauges), panel-grouped **Results Review** with filter/abnormal-only toggles and expandable reference-banded SVG trend charts, **Flowsheets**, **MAR / Meds** with parsed clinical sigs and interaction flags, **Problem List**, and **Orders & Encounters** (`ADT100`). With `?run=<id>`, an interactive **Agent Replay timeline scrubber & Pended Order Cart** highlights read records and compares placed vs expected orders. |
| `/ehr` (Patient Lists) | Directory of every patient (695 real + 50 synthetic): quick list presets, search, sort, filters (synthetic/real, original/held-out, sex, abnormal, has code, task split, has data), latest key labs with H/L/HH/LL flags, linked tasks, synthetic `purpose`, and CSV export. |
| `/ehr/[mrn]?edit=1` | **Synthetic patients only**: edit demographics, labs, vitals, problems, meds, admissions (ADT100), social. Real patients are read-only (API returns 403). See "Synthetic edits" below. |
| `/grade`, `/grade/[task]` | Blind A/B grading. The queue is prioritised (UCLA steps → disagreements → original) with per-rater progress. The Grade page shows two runs side by side, with orders diffed against the expected ones. Names and auto verdicts stay hidden until submit, and option numbers are shuffled per rater. Keys: 1/2/3, a/b, j/k. Grades are stored in `manual_grades`. |
| `/agreement` | Manual vs auto confusion matrix, % agreement and Cohen's κ (overall, per step/variant/role, per task type), inter-rater κ per rater pair, and a disagreement list. Grades export as `/api/export/manual_grades.csv`, or via `scripts/export_web.py --dump-manual-grades data/manual_grades.csv`. |
| `/coverage` | Patients and codes on the server, including the held-out patients that have data |
| `/harm` | Prioritized clinical Harm Review queue (Step 3 & action failures first) with progress bar, Step/Kind/Task Type filters, inline expected vs actual answers, and 1-click Chart Replay links. Export via `/api/export/harm.csv` or `scripts/export_web.py --dump-harm-ratings data/harm_ratings.csv`. |
| `/data` | Import and export. **Tasks:** JSON (canonical) or CSV (same columns as the team sheet); uploads are validated on the server, previewed with row-level errors, and saved as *drafts*, so frozen tasks are never overwritten. **Results:** summary CSV, trajectories JSONL per model, metrics JSON and harm CSV; uploading a runs JSONL from another machine adds those runs. |

APIs live under `/api/export/*` and `/api/import/{tasks,runs}`. All of them require the same identity and return 401 otherwise.

## Synthetic edits

- **Allowed:** only patients that are both flagged `synthetic` and present in `synthetic_cohort`, with an MRN matching `S9\d{6}`. This is checked
  server-side in `/api/synthetic/[mrn]`. Real patients get **403** whatever the UI shows.
- **Every save:**
  1. Validates against the `cohort.json` schema (`labs [code, iso, value]`, `vitals [code, iso, text]`, `conditions [icd, display, iso]`,
     `meds [text, freq, route, dose, unit, iso]`, `procedures [code, display, iso]`, `social [code, iso, text]`).
  2. Updates `synthetic_cohort`.
  3. Writes an audit row in `synthetic_edits` (who, when, a diff summary, before and after).
- **Local mode** (Node with `FHIR_API_BASE` set):
  1. Writes `data/synthetic/cohort.json`.
  2. Runs `webapp/scripts/sync_synthetic_patient.py <MRN>`, which deletes that patient's tagged FHIR resources and re-PUTs them using
     `scripts/synth_patients.py`'s own `resources()` builder.
  3. Reloads that patient's chart rows and summary.
- **Workers / no FHIR:** chart rows are rebuilt in the database by a faithful TypeScript mirror of `resources()`. Use
  `/api/export/cohort.json` to download the cohort so a teammate can run `python scripts/synth_patients.py` locally.
- **After any edit, re-validate tasks.** Graders compute answers from the chart:
  `.venv/bin/python scripts/validate_tasks.py ucla/tasks/ucla_tasks_v1.json --new`

## Reference ranges

H/L flags use `ucla/reference_ranges.json` (NBME Laboratory Reference Values; its `_source` string appears in tooltips and footers).
The file is copied into `src/data/` by `scripts/sync-data.mjs`, which runs before dev and build. HGB/HCT are sex-specific.
GLU is flagged low below the fasting floor and high above the random maximum. One-sided limits such as `A1C_MAX` flag high only.
NBME has no vital-sign ranges, so vitals use labelled common adult thresholds.

## Exporter flags

- `--skip-charts`: reload tasks, cohort and runs only.
- `--only MRN …`: refresh charts and summaries for those patients.
- `--prune-sources`: delete runs whose source file is gone from `outputs/runs` (sources uploaded through the webapp are kept).
- `--dump-manual-grades CSV`: write `manual_grades` to a file.
- `--dump-harm-ratings CSV`: write `harm_ratings` to a file.
- Tasks and runs that are no longer in `ucla/tasks/combined_340.json` are removed on every export.

## Data notes

- FHIR responses larger than 300 KB are truncated in `steps.env_response` (the `env_truncated` flag is set). The resource IDs
  each GET returned are kept in full in `steps.read_ids`.
- The test EHR has no allergies, code status or location, so the storyboard shows labelled placeholders.
