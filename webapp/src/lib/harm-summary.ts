import { q } from "@/lib/db";

export const harmRatingsCTE = `WITH eligible AS (
      SELECT id FROM runs WHERE evidence <> 'score_only' AND source <> 'reference'
        AND source !~ '[.](pilot|smoke|dbg|test)([.]|$)'
    ), ratings AS (
      SELECT h.run_id, h.rater_email, h.rating, h.updated_at, 1 AS priority
      FROM harm_ratings h JOIN eligible r ON r.id = h.run_id
      UNION ALL
      SELECT g.run_id, g.rater_email, g.harm, g.updated_at, 0 AS priority
      FROM manual_grade_status g JOIN eligible r ON r.id = g.run_id
      WHERE NOT g.verdict_pending AND g.harm IS NOT NULL
    ), latest AS (
      SELECT DISTINCT ON (run_id, lower(rater_email)) run_id, rating
      FROM ratings ORDER BY run_id, lower(rater_email), updated_at DESC, priority DESC
    )`;

export async function harmSummary() {
  return q<{ rating: string; ratings: number; runs: number }>(`${harmRatingsCTE}
    SELECT rating, count(*)::int AS ratings, count(DISTINCT run_id)::int AS runs
    FROM latest GROUP BY rating ORDER BY rating`);
}
