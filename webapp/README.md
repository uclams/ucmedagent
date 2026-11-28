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
- **Auth:** **Supabase Auth** with the app's own sign-in pages: email and password, then a 6-digit code from an
  authenticator app (TOTP). Every page and API route needs a session that is
  - verified (token signature via `getClaims`, and still live via `getUser`, so sign-outs and resets apply at once),
  - for an email in `ALLOWED_EMAILS`,
  - upgraded to AAL2 by an authenticator code entered in the last 12 hours.

  There is no self sign-up: accounts are created with `pnpm auth:admin`, which prints one-time setup links. The rules
  live in `src/lib/supabase/policy.ts`; `src/middleware.ts` only routes people to the right sign-in step, and pages,
  route handlers and server actions check the session again (`src/lib/session.ts`). Signed-out API calls get HTTP 401.
  The verified email is the identity used for grades, harm ratings and uploads.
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

`DEV_USER_EMAIL` skips sign-in during local development. **It is ignored whenever `NODE_ENV=production`**, which covers
`next build`, `next start`, Vercel and deployed Workers. To try the real sign-in locally, leave `DEV_USER_EMAIL` empty and set the
three `NEXT_PUBLIC_SUPABASE_*`/`SUPABASE_SECRET_KEY` values; `pnpm e2e:auth` then exercises the whole flow against a running
server (it creates and deletes two throwaway `@example.com` accounts, which must be in your local `ALLOWED_EMAILS`).

`pnpm preview` builds the Worker and runs it locally in workerd, using the local Hyperdrive connection string from `wrangler.jsonc`.

## Environment

| Variable | Where | Purpose |
|---|---|---|
| `ALLOWED_EMAILS` | Vercel / wrangler `vars` / `.env.local` | Comma-separated, case-insensitive allowlist. Currently sarahwu26@g.ucla.edu, sanfilippomike@g.ucla.edu, snair23@g.ucla.edu, DStefan@mednet.ucla.edu. |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel / `.env.local` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel / `.env.local` | The project's publishable key (`sb_publishable_…`). Public by design; only used server-side here. |
| `SUPABASE_SECRET_KEY` | `.env.local` of the admin machine only | Secret key (`sb_secret_…`) for `pnpm auth:admin` and `pnpm e2e:auth`. **Never** set it on Vercel. |
| `APP_URL` | `.env.local` of the admin machine | Base URL printed in setup links (default `https://ucmedagent.com`) |
| `SUPABASE_ACCESS_TOKEN` | shell, when needed | Personal access token for `pnpm auth:config` (and optional link-lifetime lookup in `auth:admin`) |
| `HYPERDRIVE` | wrangler `hyperdrive` binding | Postgres connection, pooled by Cloudflare |
| `DATABASE_URL` | Vercel / `.env.local` | Server-only Postgres URL used when no Hyperdrive binding is present |
| `DATABASE_CA_CERT` | Vercel | Supabase CA certificate in PEM format for Postgres TLS verification |
| `DEV_USER_EMAIL` | `.env.local` only | Skip sign-in locally as this allowlisted user (ignored in production) |
| `FHIR_API_BASE` | `.env.local` only | Enables **local mode** for synthetic edits: write `data/synthetic/cohort.json` and reload the patient into FHIR. Leave unset on Workers. |

## Hosted study workspace

`https://ucmedagent.com` is the `ucmedagent` Vercel project behind Cloudflare DNS, with Postgres and Auth in the
`ucmedagent` Supabase project. The four invited accounts sign in with the app’s password and authenticator code.

The hosted Step 3 revision contains 98 synthetic charts, 71 benchmark tasks (all 65 Step 3 cases and six Step 1 cases), and
511 scored runs. Of these, 437 have synthetic replays and 74 have score summaries. The protected [Study results](https://ucmedagent.com/results) page covers the entire seven-model Steps 1–2 batch, including the cases whose underlying records stay in the restricted archive. The 425-task benchmark continues to be available on the local test server.
Set `MAB_DATASET=synthetic` on Vercel to label this benchmark subset in the overview. The application uses a dedicated
Postgres role in the private `medagentbench` schema. Vercel `DATABASE_URL` is the role's transaction-pooler URL without
SSL query parameters. `DATABASE_CA_CERT` contains the Supabase CA PEM used to verify that TLS connection.

Deploy from `webapp/` with `vercel deploy --prod`. The Vercel Production environment needs `ALLOWED_EMAILS`,
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`, `DATABASE_CA_CERT` and `MAB_DATASET`.

### Accounts and sign-in

Run these from `webapp/` on the admin machine (its `.env.local` holds `SUPABASE_SECRET_KEY`, `APP_URL` and the same
`ALLOWED_EMAILS`). No email is ever sent; share each printed link privately.

```bash
pnpm auth:admin invite someone@g.ucla.edu   # create the account; prints a one-time setup link
pnpm auth:admin list                        # who has an account, an authenticator, last sign-in
pnpm auth:admin reset someone@g.ucla.edu    # lost phone or password: removes the authenticator, scrambles the password, new link
pnpm auth:admin delete someone@g.ucla.edu --yes
```

The link opens a confirmation page; pressing **Continue** spends the token (so chat link previews cannot use it up), then the
person chooses a password and scans a QR code with an authenticator app. Links are single use and last 24 hours once
`pnpm auth:config --apply` has set `mailer_otp_exp`.

**Adding a person:** add the email to `ALLOWED_EMAILS` on Vercel (and redeploy) and in the admin `.env.local`, then `invite`.
**Removing a person:** take the email out of `ALLOWED_EMAILS` (they are refused at once) and `delete` the account.

`pnpm auth:config` shows the project's Supabase Auth settings against what the app expects (sign-ups off, 12-character
passwords with letters and digits, 24 h links, authenticator MFA on); `pnpm auth:config --apply` changes them. It needs
`SUPABASE_ACCESS_TOKEN`.

### November 27 results release

From the repository root, `.venv/bin/python -m scripts.steps12_release --merge-local --snapshot-free` verifies the pinned delivery against the frozen tasks and local FHIR snapshot. It writes the aggregate and dated scheduler snapshot to `webapp/src/data/`. The source archive and staged review data stay in the ignored `medagent/` directory. The optional local merge adds scored records by model, task and repeat. It preserves existing Step 3 runs.

For an existing hosted installation, use the configured private schema and libpq environment with `python -m scripts.publish_steps12 prepare` and `python -m scripts.publish_steps12 publish`. Each accepts `--dry-run`. Preparation adds evidence availability and snapshots the affected original grades. Release import verifies every synthetic record, runs in one transaction and rejects conflicting existing rows. A second import verifies the stored rows. Promote the app that handles withheld evidence before publishing new grading options.

The aggregate CSV includes the run and task denominators. Manual-grade exports include `verdict_pending` and `preference_pending`. Exclude each pending field from its corresponding analysis. Score-only trajectory exports use null for unavailable steps.


## Alternate Cloudflare Workers deployment

Use a separate hostname in `wrangler.jsonc` for this deployment while Vercel serves `ucmedagent.com`.

1. **DNS.** The alternate hostname must be in an active zone in the Cloudflare account. The custom domain in `wrangler.jsonc`
   creates the DNS record and certificate on the first deploy.
2. **Postgres host.** Use a Postgres database approved for the study data. The full snapshot is about 320 MB including
   indexes. Once cloud hosting is approved for the snapshot, load it from a machine that can reach both the FHIR server
   and the database using `DATABASE_URL='postgresql://…?sslmode=require' .venv/bin/python scripts/export_web.py`.
3. **Hyperdrive.** Run `pnpm wrangler hyperdrive create mab-db --connection-string='postgresql://…'` and put the returned id into
   `wrangler.jsonc` as `hyperdrive[0].id`.
4. **Sign-in.** Put `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `ALLOWED_EMAILS` in `wrangler.jsonc`
   → `vars`, and add the Worker hostname to the Supabase redirect allow list (`SITE_URL=… pnpm auth:config --apply`).
5. **Deploy.** Run `pnpm run deploy`, which does an OpenNext build followed by `wrangler deploy`. `workers_dev` and preview URLs are disabled.
6. **Check:** in a private window the hostname redirects to `/login`, and `/api/export/tasks.json` without a session returns 401.

## Pages

| Route | What it shows |
|---|---|
| `/` | Executive KPI summary + full-evaluation leaderboard (separated cleanly from 10-task pilots & reference runs) by model × split × look-up/action with Wilson 95% CIs, consistency, $/task, and s/task. |
| `/tasks`, `/tasks/[id]` | Task explorer with each full model's pass rate across runs, and task detail (instruction, context, runs) |
| `/runs`, `/runs/[id]`, `/compare` | Trajectory list. The step viewer shows model output → GET/POST/FINISH → FHIR URL → resources returned (resolved against the chart) → message sent back, then the final answer next to the grader's expectation. Two runs can be compared side by side. |
| `/ehr`, `/ehr/[mrn]` | Patient Lists (with quick presets) and Clinical Workstation Chart: Open-Chart Workspace Header with patient switcher and **in-chart Agent Replay selector**, sticky Storyboard with **live BestPractice Advisory (BPA) safety alerts** (pregnancy, anticoagulation, AKI, worsening anemia, abnormal `<24h` labs), **Summary** (Chem-7/BMP & CBC SVG fishbones, live clinical calculators for Corrected Ca / Anion Gap / ASCVD PCE / Cr delta / 72h Hgb / A1c recency, key labs with inline reference range gauges), panel-grouped **Results Review** with filter/abnormal-only toggles and expandable reference-banded SVG trend charts, **Flowsheets**, **MAR / Meds** with parsed clinical sigs and interaction flags, **Problem List**, and **Orders & Encounters** (`ADT100`). With `?run=<id>`, an interactive **Agent Replay timeline scrubber & Pended Order Cart** highlights read records and compares placed vs expected orders. |
| `/ehr` (Patient Lists) | Directory of every patient (695 real + 98 synthetic): quick list presets, search, sort, filters (synthetic/real, original/held-out, sex, abnormal, has code, task split, has data), latest key labs with H/L/HH/LL flags, linked tasks, synthetic `purpose`, and CSV export. |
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
