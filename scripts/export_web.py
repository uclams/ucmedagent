"""Load tasks, models, runs/steps, patient chart snapshots and coverage into the webapp's Postgres.

  DATABASE_URL=postgresql://mab:mab@localhost:5433/mab .venv/bin/python scripts/export_web.py
  ... --skip-charts            # runs/tasks only (fast)
  ... --runs outputs/runs/haiku-5.5.jsonl

Idempotent: everything is upserted. Large FHIR responses are truncated to 300 KB (flagged); the resource ids
each GET returned are parsed out (steps.read_ids, e.g. "Observation/123") so the EHR view can highlight them.
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
import psycopg
from psycopg.types.json import Jsonb

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.fhir_inventory import fetch_all  # noqa: E402
from scripts.io_formats import kind_of  # noqa: E402

MAX_ENV = 300_000
GET_PREFIX = "Here is the response from the GET request:\n"
GET_SUFFIX = ". Please call FINISH if you have got answers for all the questions and finished all the requested tasks"
RESOURCES = ["Observation", "Condition", "MedicationRequest", "Procedure"]


def read_ids_of(env: str | None) -> list[str]:
    if not env or not env.startswith(GET_PREFIX):
        return []
    body = env[len(GET_PREFIX):]
    if body.endswith(GET_SUFFIX):
        body = body[: -len(GET_SUFFIX)]
    try:
        b = json.loads(body)
    except Exception:
        return []
    return [f"{e['resource']['resourceType']}/{e['resource']['id']}" for e in b.get("entry", []) if "resource" in e]


def schema(conn):
    for name in ("schema.sql", "grading-evidence.sql"):
        conn.execute((ROOT / "webapp/db" / name).read_text())


def load_models(conn):
    models = json.loads((ROOT / "ucla/models.json").read_text())
    rows = [(k, m["label"], m.get("group"), m.get("openrouter_id"), m.get("published_sr"), False) for k, m in models.items()]
    rows.append(("reference", "Reference (grader-expected)", "reference", None, None, True))
    with conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO models VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (key) DO UPDATE SET label=EXCLUDED.label,
               grp=EXCLUDED.grp, openrouter_id=EXCLUDED.openrouter_id, published_sr=EXCLUDED.published_sr,
               is_reference=EXCLUDED.is_reference""", rows)
    print(f"models: {len(rows)}")


def load_tasks(conn) -> list[dict]:
    tasks = json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())
    with conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO tasks VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (id) DO UPDATE SET
               new_id=EXCLUDED.new_id, split=EXCLUDED.split, base_type=EXCLUDED.base_type, kind=EXCLUDED.kind,
               instruction=EXCLUDED.instruction, context=EXCLUDED.context, eval_mrn=EXCLUDED.eval_mrn, sol=EXCLUDED.sol,
               variant_tags=EXCLUDED.variant_tags, status=EXCLUDED.status, notes=EXCLUDED.notes, raw=EXCLUDED.raw""",
            [(t["id"], t.get("new_id"), t.get("split", "original"), t.get("base_type") or t["id"].split("_")[0],
              t.get("kind") or kind_of(t["id"]), t["instruction"], t["context"], t.get("eval_MRN"),
              Jsonb(t["sol"]) if "sol" in t else None, t.get("variant_tags", []), t.get("status"), t.get("notes"), Jsonb(t))
             for t in tasks])
        ids = [t["id"] for t in tasks]
        cur.execute("DELETE FROM tasks WHERE NOT (id = ANY(%s))", (ids,))
        stale = cur.rowcount
        cur.execute("DELETE FROM runs WHERE NOT (task_id = ANY(%s))", (ids,))  # runs of tasks no longer in the task file
        stale_runs = cur.rowcount
    print(f"tasks: {len(tasks)} (removed {stale} stale tasks, {stale_runs} stale runs)")
    return tasks


def load_runs(conn, files: list[Path], task_ids: set[str] | None = None):
    """Load run files. Runs of tasks that are not in the task file (e.g. retired Step 3 v1 tasks) are skipped."""
    if task_ids is None:
        task_ids = {t["id"] for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())}
    n_runs = n_steps = n_skip = 0
    for f in files:
        source = f.stem
        with conn.cursor() as cur, f.open() as fh:
            for line in fh:
                if not line.strip():
                    continue
                r = json.loads(line)
                if r["task_id"] not in task_ids:
                    n_skip += 1
                    continue
                if r.get("graded") is False:  # recorded with run.py --no-grade; scripts/regrade.py grades it
                    n_skip += 1
                    continue
                rid = f"{source}:{r['task_id']}:{r['run']}"
                tot = r.get("totals", {})
                fin = r.get("finished_at")
                cur.execute(
                    """INSERT INTO runs (id, source, model_key, model, task_id, run, split, status, correct, result, grader_log, prompt_tokens, completion_tokens, cost_usd, n_steps, wall_s, expected, model_params, finished_at) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                       ON CONFLICT (id) DO UPDATE SET status=EXCLUDED.status, correct=EXCLUDED.correct, result=EXCLUDED.result,
                       grader_log=EXCLUDED.grader_log, prompt_tokens=EXCLUDED.prompt_tokens,
                       completion_tokens=EXCLUDED.completion_tokens, cost_usd=EXCLUDED.cost_usd, n_steps=EXCLUDED.n_steps,
                       wall_s=EXCLUDED.wall_s, expected=EXCLUDED.expected, model_params=EXCLUDED.model_params,
                       finished_at=EXCLUDED.finished_at, split=EXCLUDED.split""",
                    (rid, source, r.get("model_key", source), r.get("model"), r["task_id"], r["run"], r.get("split"),
                     r["status"], bool(r["correct"]), r.get("result"), r.get("grader_log"),
                     tot.get("prompt_tokens", 0), tot.get("completion_tokens", 0), tot.get("cost_usd", 0),
                     len(r.get("steps", [])), r.get("wall_s", 0), Jsonb(r["expected"]) if r.get("expected") else None,
                     Jsonb(r.get("model_params") or {}),
                     datetime.fromtimestamp(fin, timezone.utc) if isinstance(fin, (int, float)) else None))
                cur.execute("DELETE FROM steps WHERE run_id=%s", (rid,))
                rows = []
                for i, s in enumerate(r.get("steps", [])):
                    env = s.get("env_response")
                    size = len(env.encode()) if env else 0
                    rows.append((rid, i, s.get("round"), s.get("action"), s.get("model_output"), s.get("url"),
                                 Jsonb(s["payload"]) if s.get("payload") is not None else None, s.get("payload_error"),
                                 env[:MAX_ENV] if env else None, size > MAX_ENV, size, s.get("fhir_ok"), read_ids_of(env),
                                 s.get("prompt_tokens", 0), s.get("completion_tokens", 0), s.get("cost_usd", 0),
                                 s.get("latency_s", 0), s.get("model_error")))
                cur.executemany("INSERT INTO steps VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)", rows)
                n_runs += 1
                n_steps += len(rows)
        conn.commit()
        print(f"runs from {f.name}: cumulative {n_runs} runs, {n_steps} steps" + (f", {n_skip} retired-task runs skipped" if n_skip else ""))


def is_synthetic(p: dict, mrn: str) -> bool:
    tags = (p.get("meta") or {}).get("tag") or []
    return mrn.startswith("S9") or any(t.get("code") == "synthetic" for t in tags)


def load_patients_and_coverage(conn, base: str, tasks: list[dict]):
    """Patients come straight from FHIR (so synthetic patients added later appear); coverage from data/derived."""
    d = ROOT / "data/derived"
    from scripts.fhir_inventory import mrn_of, used_mrns
    used = used_mrns([t for t in tasks if t.get("split", "original") == "original"])
    cov = pd.read_csv(d / "coverage_counts.csv")
    has = set(cov[cov.filter(like="n_").sum(axis=1) > 0].mrn)
    rows, synth = [], set()
    for p in fetch_all(base, "Patient", {"_count": 1000}):
        mrn = mrn_of(p)
        name = (p.get("name") or [{}])[0]
        syn = is_synthetic(p, mrn)
        if syn:
            synth.add(mrn)
        race = next((x.get("valueCodeableConcept", {}).get("coding", [{}])[0].get("display") for x in p.get("extension", [])
                     if x.get("url", "").endswith("us-core-race")), None)
        rows.append((mrn, p.get("id"), name.get("family"), " ".join(name.get("given", [])), p.get("birthDate"),
                     p.get("gender"), mrn in used, mrn in has, syn, race))
    with conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO patients (mrn, fhir_id, family, given, birth_date, gender, used, has_data, synthetic, race)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (mrn) DO UPDATE SET fhir_id=EXCLUDED.fhir_id,
               family=EXCLUDED.family, given=EXCLUDED.given, birth_date=EXCLUDED.birth_date, gender=EXCLUDED.gender,
               used=EXCLUDED.used, has_data=patients.has_data OR EXCLUDED.has_data, synthetic=EXCLUDED.synthetic, race=EXCLUDED.race""", rows)
        cur.executemany(
            """INSERT INTO coverage_counts VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (mrn) DO UPDATE SET used=EXCLUDED.used,
               n_observation=EXCLUDED.n_observation, n_condition=EXCLUDED.n_condition,
               n_medicationrequest=EXCLUDED.n_medicationrequest, n_procedure=EXCLUDED.n_procedure""",
            [(r.mrn, bool(r.used), int(r.n_Observation), int(r.n_Condition), int(r.n_MedicationRequest), int(r.n_Procedure))
             for r in cov.itertuples(index=False)])
        codes = pd.read_csv(d / "coverage_codes.csv").fillna("")
        codes = codes.drop_duplicates(["mrn", "resource", "code"])
        cur.execute("TRUNCATE coverage_codes")
        cur.executemany("INSERT INTO coverage_codes VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                        [(r.mrn, r.resource, str(r.code), str(r.display), int(r.n), int(r.n_24h), str(r.latest_time),
                          str(r.latest_value)) for r in codes.itertuples(index=False)])
    conn.commit()
    print(f"patients: {len(rows)} (with data {len(has)}, synthetic {len(synth)}); coverage codes: {len(codes)}")
    return sorted(has | synth)


def load_cohort(conn):
    """data/synthetic/cohort.json → synthetic_cohort (the editable source of truth for synthetic patients)."""
    p = ROOT / "data/synthetic/cohort.json"
    if not p.exists():
        print("no data/synthetic/cohort.json")
        return
    cohort = json.loads(p.read_text())["patients"]
    with conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO synthetic_cohort (mrn, record, abnormal, purpose, updated_by) VALUES (%s,%s,%s,%s,'export_web.py')
               ON CONFLICT (mrn) DO UPDATE SET record=EXCLUDED.record, abnormal=EXCLUDED.abnormal, purpose=EXCLUDED.purpose,
               updated_at=now(), updated_by=EXCLUDED.updated_by""",
            [(r["mrn"], Jsonb(r), bool(r.get("abnormal")), r.get("purpose")) for r in cohort])
        cur.execute("DELETE FROM synthetic_cohort WHERE NOT (mrn = ANY(%s))", ([r["mrn"] for r in cohort],))
    conn.commit()
    print(f"synthetic cohort: {len(cohort)} ({sum(bool(r.get('abnormal')) for r in cohort)} abnormal)")


def refresh_summaries(conn, mrns=None):
    with conn.cursor() as cur:
        if mrns is None:
            cur.execute("SELECT mrn FROM patients")
            mrns = [r[0] for r in cur.fetchall()]
        for m in mrns:
            cur.execute("SELECT mab_refresh_summary(%s)", (m,))
    conn.commit()
    print(f"patient summaries: {len(mrns)}")


def compact(res_type: str, r: dict, mrn: str):
    cc = r.get("code") or r.get("medicationCodeableConcept") or {}
    c = (cc.get("coding") or [{}])[0]
    t = None
    for k in ("effectiveDateTime", "authoredOn", "recordedDate", "onsetDateTime", "performedDateTime"):
        if r.get(k):
            t = r[k]
            break
    if not t and isinstance(r.get("performedPeriod"), dict):
        t = r["performedPeriod"].get("start")
    vq = r.get("valueQuantity") or {}
    cat = ((r.get("category") or [{}])[0].get("coding") or [{}])[0].get("code") if r.get("category") else None
    vt = r.get("valueString")
    if res_type == "MedicationRequest":
        di = (r.get("dosageInstruction") or [{}])[0]
        vt = di.get("text") or json.dumps(di)[:300] if di else None
    status = r.get("status") or ((r.get("clinicalStatus") or {}).get("coding") or [{}])[0].get("code")
    num = vq.get("value")
    if num is None and isinstance(vt, str):
        try:
            num = float(vt)  # vitals are stored as numeric strings (e.g. SpO2 "97", Temp "97.5" °F)
        except ValueError:
            pass
    return (res_type, r["id"], mrn, c.get("code") or cc.get("text"), c.get("display") or cc.get("text"), t,
            num, vt, vq.get("unit"), cat, status)


def load_charts(conn, base: str, mrns: list[str], workers: int):
    def pull(mrn):
        rows = []
        for res in RESOURCES:
            rows += [compact(res, r, mrn) for r in fetch_all(base, res, {"patient": mrn, "_count": 5000})]
        return mrn, rows

    total = 0
    with cf.ThreadPoolExecutor(workers) as ex:
        for mrn, rows in ex.map(pull, mrns):
            with conn.cursor() as cur:
                cur.execute("DELETE FROM chart_rows WHERE mrn=%s", (mrn,))
                with cur.copy("COPY chart_rows (resource,fhir_id,mrn,code,display,time,value_num,value_text,unit,category,status) FROM STDIN") as cp:
                    for row in rows:
                        cp.write_row(row)
            conn.commit()
            total += len(rows)
    print(f"chart rows: {total} for {len(mrns)} patients")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default=os.environ.get("DATABASE_URL", "postgresql://mab:mab@localhost:5433/mab"))
    ap.add_argument("--fhir", default="http://localhost:8080/fhir/")
    ap.add_argument("--runs", nargs="*", default=None)
    ap.add_argument("--skip-charts", action="store_true")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--prune-sources", action="store_true",
                    help="delete runs whose source has no file in outputs/runs and was not uploaded through the webapp")
    ap.add_argument("--dump-manual-grades", metavar="CSV", help="write manual_grades to CSV (e.g. data/manual_grades.csv) and exit")
    ap.add_argument("--dump-harm-ratings", metavar="CSV", help="write harm_ratings to CSV (e.g. data/harm_ratings.csv) and exit")
    ap.add_argument("--only", nargs="*", help="refresh charts + summaries for these MRNs only (used after a synthetic edit)")
    a = ap.parse_args()
    files = [Path(p) for p in a.runs] if a.runs else sorted((ROOT / "outputs/runs").glob("*.jsonl"))
    if a.dump_manual_grades:
        import csv
        cols = ["model_key", "task_id", "run", "rater_email", "verdict", "harm", "category", "note", "preference",
                "source", "run_id", "side", "blind", "created_at", "verdict_pending", "preference_pending"]
        with psycopg.connect(a.db) as conn:
            schema(conn)
            rows = conn.execute(f"SELECT {', '.join(cols)} FROM manual_grade_status ORDER BY task_id, model_key, run, rater_email").fetchall()
        Path(a.dump_manual_grades).parent.mkdir(parents=True, exist_ok=True)
        with open(a.dump_manual_grades, "w", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(cols)
            w.writerows([["" if v is None else (str(v).lower() if isinstance(v, bool) else v.isoformat() if hasattr(v, "isoformat") else v) for v in r] for r in rows])
        print(f"manual grades: {len(rows)} rows → {a.dump_manual_grades}")
        return
    if a.dump_harm_ratings:
        import csv
        cols = ["run_id", "source", "model_key", "task_id", "run", "rater_email", "rating", "note", "created_at", "updated_at"]
        with psycopg.connect(a.db) as conn:
            schema(conn)
            rows = conn.execute(
                """SELECT h.run_id, r.source, r.model_key, r.task_id, r.run, h.rater_email, h.rating, h.note, h.created_at, h.updated_at
                     FROM harm_ratings h JOIN runs r ON r.id = h.run_id ORDER BY h.run_id, h.rater_email"""
            ).fetchall()
        Path(a.dump_harm_ratings).parent.mkdir(parents=True, exist_ok=True)
        with open(a.dump_harm_ratings, "w", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(cols)
            w.writerows([["" if v is None else (v.isoformat() if hasattr(v, "isoformat") else v) for v in r] for r in rows])
        print(f"harm ratings: {len(rows)} rows → {a.dump_harm_ratings}")
        return
    if a.only:
        with psycopg.connect(a.db) as conn:
            schema(conn)
            load_charts(conn, a.fhir, a.only, a.workers)
            conn.execute("UPDATE patients p SET has_data = EXISTS (SELECT 1 FROM chart_rows c WHERE c.mrn = p.mrn) WHERE mrn = ANY(%s)", (a.only,))
            conn.commit()
            refresh_summaries(conn, a.only)
        return
    with psycopg.connect(a.db) as conn:
        schema(conn)
        load_models(conn)
        tasks = load_tasks(conn)
        conn.commit()
        has = load_patients_and_coverage(conn, a.fhir, tasks)
        load_cohort(conn)
        load_runs(conn, files)
        if a.prune_sources and not a.runs:
            keep = [f.stem for f in files]
            cur = conn.execute(
                """DELETE FROM runs WHERE NOT (source = ANY(%s)) AND source NOT IN
                   (SELECT regexp_replace(filename, '\\.jsonl$', '') FROM task_uploads WHERE kind = 'runs')""", (keep,))
            print(f"pruned {cur.rowcount} runs from sources without a file")
            conn.commit()
        if not a.skip_charts:
            mrns = sorted(set(has) | {t["eval_MRN"] for t in tasks if t.get("eval_MRN")})
            load_charts(conn, a.fhir, mrns, a.workers)
            conn.execute("UPDATE patients p SET has_data = EXISTS (SELECT 1 FROM chart_rows c WHERE c.mrn = p.mrn)")
            conn.commit()
        refresh_summaries(conn)


if __name__ == "__main__":
    main()
