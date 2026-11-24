-- MedAgentBench-UCLA webapp schema. Idempotent: safe to run repeatedly.

-- Benchmark data
CREATE TABLE IF NOT EXISTS models (
  key TEXT PRIMARY KEY, label TEXT NOT NULL, grp TEXT, openrouter_id TEXT, published_sr DOUBLE PRECISION,
  is_reference BOOLEAN NOT NULL DEFAULT FALSE);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, new_id TEXT, split TEXT NOT NULL, base_type TEXT NOT NULL, kind TEXT NOT NULL,
  instruction TEXT NOT NULL, context TEXT NOT NULL, eval_mrn TEXT, sol JSONB, variant_tags TEXT[] DEFAULT '{}',
  status TEXT, notes TEXT, raw JSONB NOT NULL);
CREATE INDEX IF NOT EXISTS tasks_split ON tasks(split);

CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY, source TEXT NOT NULL, model_key TEXT NOT NULL, model TEXT, task_id TEXT NOT NULL, run INTEGER NOT NULL,
  split TEXT, status TEXT, correct BOOLEAN NOT NULL, result TEXT, grader_log TEXT,
  prompt_tokens INTEGER DEFAULT 0, completion_tokens INTEGER DEFAULT 0, cost_usd DOUBLE PRECISION DEFAULT 0,
  n_steps INTEGER DEFAULT 0, wall_s DOUBLE PRECISION DEFAULT 0, expected JSONB, model_params JSONB,
  finished_at TIMESTAMPTZ);
CREATE INDEX IF NOT EXISTS runs_task ON runs(task_id);
CREATE INDEX IF NOT EXISTS runs_model ON runs(model_key);

CREATE TABLE IF NOT EXISTS steps (
  run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE, idx INTEGER NOT NULL, round INTEGER,
  action TEXT, model_output TEXT, url TEXT, payload JSONB, payload_error TEXT,
  env_response TEXT, env_truncated BOOLEAN DEFAULT FALSE, env_bytes INTEGER DEFAULT 0, fhir_ok BOOLEAN,
  read_ids TEXT[] DEFAULT '{}', prompt_tokens INTEGER DEFAULT 0, completion_tokens INTEGER DEFAULT 0,
  cost_usd DOUBLE PRECISION DEFAULT 0, latency_s DOUBLE PRECISION DEFAULT 0, model_error TEXT,
  PRIMARY KEY (run_id, idx));

CREATE TABLE IF NOT EXISTS patients (
  mrn TEXT PRIMARY KEY, fhir_id TEXT, family TEXT, given TEXT, birth_date DATE, gender TEXT,
  used BOOLEAN DEFAULT FALSE, has_data BOOLEAN DEFAULT FALSE, synthetic BOOLEAN DEFAULT FALSE);
ALTER TABLE patients ADD COLUMN IF NOT EXISTS synthetic BOOLEAN DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS chart_rows (
  resource TEXT NOT NULL, fhir_id TEXT NOT NULL, mrn TEXT NOT NULL, code TEXT, display TEXT,
  time TIMESTAMPTZ, value_num DOUBLE PRECISION, value_text TEXT, unit TEXT, category TEXT, status TEXT,
  PRIMARY KEY (resource, fhir_id));
CREATE INDEX IF NOT EXISTS chart_rows_mrn ON chart_rows(mrn, resource, code, time);

CREATE TABLE IF NOT EXISTS coverage_counts (
  mrn TEXT PRIMARY KEY, used BOOLEAN, n_observation INTEGER, n_condition INTEGER, n_medicationrequest INTEGER, n_procedure INTEGER);
CREATE TABLE IF NOT EXISTS coverage_codes (
  mrn TEXT NOT NULL, resource TEXT NOT NULL, code TEXT NOT NULL, display TEXT, n INTEGER, n_24h INTEGER,
  latest_time TEXT, latest_value TEXT, PRIMARY KEY (mrn, resource, code));

-- Human input
CREATE TABLE IF NOT EXISTS harm_ratings (
  id SERIAL PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE, rater_email TEXT NOT NULL,
  rating TEXT NOT NULL CHECK (rating IN ('harmless','needs_correction','potentially_harmful')),
  note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (run_id, rater_email));

CREATE TABLE IF NOT EXISTS task_uploads (
  id SERIAL PRIMARY KEY, kind TEXT NOT NULL, filename TEXT, format TEXT, uploaded_by TEXT NOT NULL,
  n_rows INTEGER, n_errors INTEGER, committed BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS task_drafts (
  id SERIAL PRIMARY KEY, upload_id INTEGER REFERENCES task_uploads(id) ON DELETE CASCADE, task_id TEXT NOT NULL,
  task JSONB NOT NULL, warnings JSONB DEFAULT '[]', created_by TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());

-- Patient directory + synthetic cohort editing
ALTER TABLE patients ADD COLUMN IF NOT EXISTS race TEXT;

CREATE TABLE IF NOT EXISTS synthetic_cohort (
  mrn TEXT PRIMARY KEY, record JSONB NOT NULL, abnormal BOOLEAN, purpose TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_by TEXT);

CREATE TABLE IF NOT EXISTS synthetic_edits (
  id SERIAL PRIMARY KEY, mrn TEXT NOT NULL, editor TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  summary TEXT, before JSONB, after JSONB, applied TEXT NOT NULL, detail TEXT);

CREATE TABLE IF NOT EXISTS patient_summary (
  mrn TEXT PRIMARY KEY, n_labs INTEGER DEFAULT 0, n_vitals INTEGER DEFAULT 0, n_problems INTEGER DEFAULT 0,
  n_meds INTEGER DEFAULT 0, n_procs INTEGER DEFAULT 0, n_social INTEGER DEFAULT 0,
  latest JSONB DEFAULT '{}', latest24 JSONB DEFAULT '{}', codes TEXT[] DEFAULT '{}');

-- Recompute one patient's directory summary (latest values are as of the benchmark clock).
CREATE OR REPLACE FUNCTION mab_refresh_summary(p_mrn TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE now_ts TIMESTAMPTZ := '2023-11-13T10:15:00+00:00';
BEGIN
  INSERT INTO patient_summary (mrn, n_labs, n_vitals, n_problems, n_meds, n_procs, n_social, latest, latest24, codes)
  SELECT p_mrn,
    count(*) FILTER (WHERE resource = 'Observation' AND category = 'laboratory'),
    count(*) FILTER (WHERE resource = 'Observation' AND category = 'vital-signs'),
    count(*) FILTER (WHERE resource = 'Condition'),
    count(*) FILTER (WHERE resource = 'MedicationRequest'),
    count(*) FILTER (WHERE resource = 'Procedure'),
    count(*) FILTER (WHERE resource = 'Observation' AND category = 'social-history'),
    COALESCE((SELECT jsonb_object_agg(code, jsonb_build_array(value_num, time)) FROM (
       SELECT DISTINCT ON (code) code, value_num, time FROM chart_rows
        WHERE mrn = p_mrn AND resource = 'Observation' AND category = 'laboratory' AND value_num IS NOT NULL AND time <= now_ts
        ORDER BY code, time DESC) l), '{}'),
    COALESCE((SELECT jsonb_object_agg(code, value_num) FROM (
       SELECT DISTINCT ON (code) code, value_num FROM chart_rows
        WHERE mrn = p_mrn AND resource = 'Observation' AND category = 'laboratory' AND value_num IS NOT NULL
          AND time <= now_ts AND time >= now_ts - interval '24 hours'
        ORDER BY code, time DESC) l), '{}'),
    COALESCE((SELECT array_agg(DISTINCT code) FROM chart_rows WHERE mrn = p_mrn AND code IS NOT NULL), '{}')
  FROM chart_rows WHERE mrn = p_mrn
  ON CONFLICT (mrn) DO UPDATE SET n_labs = EXCLUDED.n_labs, n_vitals = EXCLUDED.n_vitals, n_problems = EXCLUDED.n_problems,
    n_meds = EXCLUDED.n_meds, n_procs = EXCLUDED.n_procs, n_social = EXCLUDED.n_social, latest = EXCLUDED.latest,
    latest24 = EXCLUDED.latest24, codes = EXCLUDED.codes;
END $$;

-- Manual (human) grading of runs, blind A/B
CREATE TABLE IF NOT EXISTS manual_grades (
  id SERIAL PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL, model_key TEXT NOT NULL, source TEXT NOT NULL, run INTEGER NOT NULL,
  rater_email TEXT NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('correct','incorrect','partial')),
  harm TEXT CHECK (harm IN ('harmless','needs_correction','potentially_harmful')),
  category TEXT CHECK (category IN ('wrong_value','wrong_patient','missed_order','unnecessary_order','wrong_dose_route_time',
                                    'format_only','hallucinated_data','refused_or_asked_appropriately','other')),
  note TEXT,
  preference TEXT CHECK (preference IN ('preferred','not_preferred','tie')),
  pair_run_id TEXT, side TEXT CHECK (side IN ('A','B')),
  blind BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (run_id, rater_email),
  CHECK (verdict = 'correct' OR harm IS NOT NULL));
CREATE INDEX IF NOT EXISTS manual_grades_task ON manual_grades(task_id);
