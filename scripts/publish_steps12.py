"""Additive import of the inspected synthetic subset into the hosted study schema.

Uses standard libpq PG* settings, with PGOPTIONS selecting the intended schema.
prepare installs the evidence schema and preserves a snapshot of the affected grades.
publish verifies the source again, then inserts the synthetic subset in one transaction.
--dry-run exercises the identical operation and rolls it back.
"""
import argparse
import hashlib
import json

import psycopg
from psycopg.types.json import Jsonb
from psycopg import sql
from scripts.steps12_release import ROOT, RELEASE, build, need

BASELINE_HASH = "86b548e5ea8c599a660a0d07746519bd3d42d461d7026dbc997c33f8e387bcfb"
A = "gemma-4-26b:task7_u24:2"
B = "haiku-5.5:task7_u24:1"
RATER = "snair23@g.ucla.edu"


def prepare(c):
    c.execute((ROOT / "webapp/db/grading-evidence.sql").read_text())
    # Identify precisely the legacy withheld rows observed before this release.
    ids = sorted(i for i, in c.execute("""SELECT id FROM runs r WHERE release_id IS NULL AND n_steps=0 AND result IS NULL
                                       AND NOT EXISTS (SELECT 1 FROM steps s WHERE s.run_id=r.id)"""))
    need(hashlib.sha256("\n".join(ids).encode()).hexdigest() == BASELINE_HASH, "Legacy evidence inventory differs from the release baseline")
    c.execute("UPDATE runs SET evidence='score_only' WHERE id=ANY(%s) AND evidence='replay'", (ids,))
    raw = [r for r in map(json.loads, (ROOT / "outputs/runs/haiku-5.5.jsonl").open()) if r["task_id"] == "task7_u24" and r["run"] == 1]
    need(len(raw) == 1 and [s["action"] for s in raw[0]["steps"]] == ["GET"]*3+["FINISH"] and raw[0]["result"] == '["92 mg/dL"]', "Private source evidence differs")
    notes = {A: "The synthetic replay shows the glucose answer with its unit. Its individual verdict remains eligible for agreement.",
             B: 'The original team run logged three GET requests, no orders, and FINISH(["92 mg/dL"]). The hosted score omitted the trajectory.'}
    for rid, pair in ((A, B), (B, A)):
        c.execute("""INSERT INTO grade_review_flags (grade_id,reason,review_verdict,review_preference,original_grade,source_summary)
            SELECT g.id, 'One side of this comparison displayed a withheld replay as an absent answer.', %s,true,to_jsonb(g),%s
            FROM manual_grades g WHERE g.run_id=%s AND g.pair_run_id=%s AND g.rater_email=%s
            ON CONFLICT (grade_id) DO NOTHING""", (rid == B, notes[rid], rid, pair, RATER))
    need(c.execute("SELECT count(*) FROM grade_review_flags WHERE original_grade->>'run_id'=ANY(%s) AND original_grade->>'rater_email'=%s", ([A, B], RATER)).fetchone()[0] == 2, "Expected original pair is unavailable")
    if c.execute("SELECT current_schema()").fetchone()[0] == "medagentbench":
        c.execute("GRANT SELECT ON manual_grade_status,grade_review_flags TO medagent_app")
        c.execute("GRANT UPDATE (reviewed_at) ON grade_review_flags TO medagent_app")


def immutable_insert(cur, table, columns, records, keys):
    """Reject conflicting existing evidence; a retry only confirms already-stored rows."""
    cols = sql.SQL(",").join(map(sql.Identifier, columns))
    pk = sql.SQL(",").join(map(sql.Identifier, keys))
    insert = sql.SQL("INSERT INTO {} ({}) VALUES ({}) ON CONFLICT ({}) DO NOTHING").format(
        sql.Identifier(table), cols, sql.SQL(",").join(sql.Placeholder() for _ in columns), pk)
    indexes = [columns.index(k) for k in keys]
    lookup = sql.SQL("SELECT {} FROM {} WHERE ").format(cols, sql.Identifier(table)) + sql.SQL(" AND ").join(
        sql.SQL("{}=%s").format(sql.Identifier(k)) for k in keys)
    cur.executemany(insert, records)
    cur.executemany(lookup, [tuple(row[i] for i in indexes) for row in records], returning=True)
    for row in records:
        expected = tuple(x.obj if isinstance(x, Jsonb) else x for x in row)
        actual = cur.fetchone()
        differences = [name for name, a, b in zip(columns, actual or (), expected) if a != b]
        need(actual is not None and not differences, f"Stored {table} conflict at {tuple(row[i] for i in indexes)}: {differences}")
        cur.nextset()


def publish(c, hosted):
    tasks = {r[0] for r in c.execute("SELECT t.id FROM tasks t JOIN synthetic_cohort p ON p.mrn=t.eval_mrn WHERE t.split='new_patient'")}
    need(tasks == {r["task_id"] for r in hosted}, "Hosted task membership differs")
    run_rows, step_rows = [], []
    all_models = json.loads((ROOT / "ucla/models.json").read_text())
    for r in hosted:
        mk, tid, rep = r["model_key"], r["task_id"], r["run"]
        rid = f"{mk}:{tid}:{rep}"
        t = r["totals"]
        run_rows.append((rid, mk, mk, all_models[mk]["openrouter_id"], tid, rep, r["split"], r["status"], r["correct"],
                         r["result"], t["prompt_tokens"], t["completion_tokens"], t["cost_usd"], len(r["steps"]) if r["evidence"] != "score_only" else None,
                         r["wall_s"], r["evidence"], RELEASE))
        for i,s in enumerate(r["steps"]):
            step_rows.append((rid, i, s["round"], s["action"], s["model_output"], s["url"],
                              Jsonb(s["payload"]) if s["payload"] is not None else None, s["fhir_ok"], s["read_ids"]))
    with c.cursor(binary=True) as cur:
        immutable_insert(cur, "runs", "id source model_key model task_id run split status correct result prompt_tokens completion_tokens cost_usd n_steps wall_s evidence release_id".split(), run_rows, ["id"])
        immutable_insert(cur, "steps", "run_id idx round action model_output url payload fhir_ok read_ids".split(), step_rows, ["run_id","idx"])
    need(c.execute("SELECT count(*) FROM runs WHERE release_id=%s", (RELEASE,)).fetchone()[0] == len(hosted), "Unexpected release rows")
    need(c.execute("SELECT count(*) FROM steps s JOIN runs r ON r.id=s.run_id WHERE r.release_id=%s", (RELEASE,)).fetchone()[0] == len(step_rows), "Unexpected release steps")
    print(f"Verified {len(hosted)} hosted scores and {len(step_rows)} synthetic steps")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("mode", choices=("prepare","publish"))
    p.add_argument("--dry-run", action="store_true")
    a = p.parse_args()
    hosted = build()[1] if a.mode == "publish" else []
    with psycopg.connect() as c:
        c.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (RELEASE,))
        if a.mode == "prepare":
            prepare(c)
        else:
            publish(c, hosted)
        if a.dry_run:
            c.rollback()
    print("Rolled back verification transaction" if a.dry_run else "Committed " + a.mode)


if __name__ == "__main__":
    main()
