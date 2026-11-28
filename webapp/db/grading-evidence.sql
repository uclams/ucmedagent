-- Availability describes the hosted evidence, independently of the benchmark outcome.
ALTER TABLE runs ADD COLUMN IF NOT EXISTS evidence TEXT NOT NULL DEFAULT 'replay'
  CHECK (evidence IN ('replay','synthetic_replay','score_only'));
ALTER TABLE runs ADD COLUMN IF NOT EXISTS release_id TEXT;

CREATE TABLE IF NOT EXISTS grade_review_flags (
  grade_id INTEGER PRIMARY KEY REFERENCES manual_grades(id) ON DELETE CASCADE,
  reason TEXT NOT NULL, review_verdict BOOLEAN NOT NULL, review_preference BOOLEAN NOT NULL,
  original_grade JSONB NOT NULL, source_summary TEXT,
  flagged_at TIMESTAMPTZ NOT NULL DEFAULT now(), reviewed_at TIMESTAMPTZ
);
CREATE OR REPLACE VIEW manual_grade_status AS
  SELECT g.*,
    (f.reviewed_at IS NULL AND COALESCE(f.review_verdict, false)) AS verdict_pending,
    (f.reviewed_at IS NULL AND COALESCE(f.review_preference, false)) AS preference_pending
  FROM manual_grades g LEFT JOIN grade_review_flags f ON g.id = f.grade_id;
