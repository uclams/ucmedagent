"""Add one model's runs on hosted synthetic tasks to the hosted study (ucmedagent.com) via the Supabase Management API.

Sends only runs of tasks that exist in the hosted schema and use synthetic patients (S9…), and drops any run whose
steps or answer mention a non-synthetic MRN. Rows are written the way the webapp's run import writes them (evidence
'replay'; rows of a verified release or with withheld evidence are never changed), with the model's label row from
ucla/models.json. A dry run (the default) executes every batch inside a transaction that is rolled back; --apply commits.
SQL literals are rendered by psycopg against the local database connection (DATABASE_URL in webapp/.env.local).

  .venv/bin/python scripts/publish_runs.py --model opus-5.5-cc
  .venv/bin/python scripts/publish_runs.py --model opus-5.5-cc --apply
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.export_web import MAX_ENV, read_ids_of  # noqa: E402

REF = "pbbaalkmhyfnwkombwyi"
SCHEMA = "medagentbench"
STANFORD_MRN = re.compile(r"\bS[0-8]\d{6}\b")  # synthetic patients are S9000001–S9000098

RUN_SQL = """INSERT INTO runs (id, source, model_key, model, task_id, run, split, status, correct, result, grader_log,
  prompt_tokens, completion_tokens, cost_usd, n_steps, wall_s, expected, model_params, finished_at, evidence)
VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'replay')
ON CONFLICT (id) DO UPDATE SET status=EXCLUDED.status, correct=EXCLUDED.correct, result=EXCLUDED.result,
  grader_log=EXCLUDED.grader_log, prompt_tokens=EXCLUDED.prompt_tokens, completion_tokens=EXCLUDED.completion_tokens,
  cost_usd=EXCLUDED.cost_usd, n_steps=EXCLUDED.n_steps, wall_s=EXCLUDED.wall_s, model_params=EXCLUDED.model_params,
  finished_at=EXCLUDED.finished_at
WHERE runs.release_id IS NULL AND runs.evidence <> 'score_only';"""
STEP_SQL = """INSERT INTO steps (run_id, idx, round, action, model_output, url, payload, payload_error, env_response,
  env_truncated, env_bytes, fhir_ok, read_ids, prompt_tokens, completion_tokens, cost_usd, latency_s, model_error)
VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s);"""
MODEL_SQL = """INSERT INTO models (key, label, grp, openrouter_id, published_sr, is_reference) VALUES (%s,%s,%s,%s,%s,false)
ON CONFLICT (key) DO UPDATE SET label=EXCLUDED.label, grp=EXCLUDED.grp, openrouter_id=EXCLUDED.openrouter_id;"""


def token() -> str:
    raw = subprocess.run(["security", "find-generic-password", "-s", "Supabase CLI", "-a", "access-token", "-w"],
                         capture_output=True, text=True, check=True).stdout.strip()
    return base64.b64decode(raw.split(":", 1)[1]).decode() if raw.startswith("go-keyring-base64:") else raw


def api(sql: str, tok: str, read_only: bool = False):
    req = urllib.request.Request(f"https://api.supabase.com/v1/projects/{REF}/database/query",
                                 data=json.dumps({"query": sql, "read_only": read_only}).encode(), method="POST",
                                 headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json",
                                          "User-Agent": "medagentbench-publish"})
    try:
        body = urllib.request.urlopen(req, timeout=300).read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Management API {e.code}: {e.read()[:600]!r}")
    return json.loads(body) if body.strip() else []


def local_cursor() -> psycopg.ClientCursor:
    env = dict(l.split("=", 1) for l in (ROOT / "webapp/.env.local").read_text().splitlines() if "=" in l and not l.startswith("#"))
    return psycopg.ClientCursor(psycopg.connect(env["DATABASE_URL"].strip().strip('"'), autocommit=True))


def load(model_key: str, hosted: set[str]) -> tuple[list[dict], list[str]]:
    tasks = {t["id"]: t for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())}
    latest = {}
    for line in (ROOT / f"outputs/runs/{model_key}.jsonl").open():
        if line.strip():
            try:
                r = json.loads(line)
            except ValueError:  # a line still being appended by a running benchmark
                continue
            if r["status"] != "model_error" and r.get("graded") is not False:  # ungraded runs wait for regrade.py
                latest[(r["task_id"], r["run"])] = r  # a retried run appends a new line; the latest attempt wins
    keep, dropped = [], []
    for (tid, _), r in sorted(latest.items()):
        if tid not in hosted or not str(tasks.get(tid, {}).get("eval_MRN", "")).startswith("S9"):
            continue
        if STANFORD_MRN.search(json.dumps(r["steps"]) + str(r.get("result"))):
            dropped.append(f"{tid} r{r['run']}")
            continue
        keep.append(r)
    return keep, dropped


def batch_sql(cur, recs: list[dict], source: str, model_row: tuple | None, commit: bool, schema: str = SCHEMA) -> list[str]:
    parts = ["BEGIN;", f"SET LOCAL search_path TO {schema};"]
    if model_row:
        parts.append(cur.mogrify(MODEL_SQL, model_row))
    for r in recs:
        rid, tot, fin = f"{source}:{r['task_id']}:{r['run']}", r.get("totals", {}), r.get("finished_at")
        parts.append(cur.mogrify(RUN_SQL, (
            rid, source, r["model_key"], r.get("model"), r["task_id"], r["run"], r.get("split"), r["status"],
            bool(r["correct"]), r.get("result"), r.get("grader_log"), tot.get("prompt_tokens", 0),
            tot.get("completion_tokens", 0), tot.get("cost_usd", 0), len(r["steps"]), r.get("wall_s", 0),
            Jsonb(r["expected"]) if r.get("expected") else None, Jsonb(r.get("model_params") or {}),
            datetime.fromtimestamp(fin, timezone.utc) if isinstance(fin, (int, float)) else None)))
        # Replace the steps only if the run row was written (a verified-release row is left alone, steps included).
        parts.append(cur.mogrify("DELETE FROM steps WHERE run_id = %s AND EXISTS (SELECT 1 FROM runs WHERE id = %s AND release_id IS NULL AND evidence = 'replay');", (rid, rid)))
        for i, s in enumerate(r["steps"]):
            env = s.get("env_response")
            size = len(env.encode()) if env else 0
            parts.append(cur.mogrify(STEP_SQL, (
                rid, i, s.get("round"), s.get("action"), s.get("model_output"), s.get("url"),
                Jsonb(s["payload"]) if s.get("payload") is not None else None, s.get("payload_error"),
                env[:MAX_ENV] if env else None, size > MAX_ENV, size, s.get("fhir_ok"), read_ids_of(env),
                s.get("prompt_tokens", 0), s.get("completion_tokens", 0), s.get("cost_usd", 0), s.get("latency_s", 0),
                s.get("model_error"))))
    parts.append("COMMIT;" if commit else "ROLLBACK;")
    return parts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True, help="model key; also the hosted source name")
    ap.add_argument("--apply", action="store_true", help="commit (default: dry run, rolled back)")
    ap.add_argument("--batch-bytes", type=int, default=1_500_000)
    ap.add_argument("--local-test", action="store_true", help="run the same statements against the local database, rolled back")
    a = ap.parse_args()
    models = json.loads((ROOT / "ucla/models.json").read_text())
    m = models[a.model]
    cur = local_cursor()
    if a.local_test:
        tok, hosted = None, {i for i, in cur.connection.execute("SELECT id FROM tasks")}
    else:
        tok = token()
        hosted = {row["id"] for row in api(f"SELECT id FROM {SCHEMA}.tasks", tok, read_only=True)}
    recs, dropped = load(a.model, hosted)
    print(f"{len(recs)} runs on hosted synthetic tasks; {len(dropped)} dropped for non-synthetic MRNs {dropped[:5]}")
    if not recs:
        return
    model_row = (a.model, m["label"], m.get("group"), m.get("openrouter_id"), m.get("published_sr"))
    batches, cur_batch, size = [], [], 0
    for r in recs:
        n = len(json.dumps(r["steps"]))
        if cur_batch and size + n > a.batch_bytes:
            batches.append(cur_batch)
            cur_batch, size = [], 0
        cur_batch.append(r)
        size += n
    batches.append(cur_batch)
    for i, b in enumerate(batches):
        stmts = batch_sql(cur, b, a.model, model_row if i == 0 else None, commit=a.apply and not a.local_test,
                          schema="public" if a.local_test else SCHEMA)
        if a.local_test:  # autocommit connection: the batch's own BEGIN … ROLLBACK frames it
            for st in stmts:
                cur.connection.execute(st)
        else:
            api("\n".join(stmts), tok)
        print(f"batch {i + 1}/{len(batches)}: {len(b)} runs {'committed' if a.apply and not a.local_test else 'ok (rolled back)'}", flush=True)
    if a.local_test:
        return
    rows = api(f"""SELECT count(*) n, sum(correct::int) k, count(DISTINCT task_id) tasks, round(sum(cost_usd)::numeric, 2) usd
                   FROM {SCHEMA}.runs WHERE source = '{a.model}'""", tok, read_only=True)
    print("hosted now:", rows)


if __name__ == "__main__":
    main()
