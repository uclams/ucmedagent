"""Append missing synthetic scores from the study snapshot. Default is a rollback rehearsal."""
import argparse
import json
from collections import Counter, defaultdict
from datetime import datetime, timezone

from psycopg.types.json import Jsonb

from scripts.publish_runs import MODEL_SQL, SCHEMA, STANFORD_MRN, api, local_cursor, token
from scripts.steps12_release import project
from scripts.study_results import HAIKU_MEDIUM, NEON_EFFORTS, ROOT, inputs, load_series, reporting_models
from scripts.synth_patients import ranges, resources


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--model", action="append", help="Publish only the specified configuration; repeat for multiple")
    args = parser.parse_args()
    tasks, labels = inputs()
    registry = reporting_models()
    snapshot = json.loads((ROOT / "webapp/src/data/study-results.json").read_bytes())
    models = [m for m in snapshot["models"] if not args.model or m["key"] in args.model]
    if not models or args.model and set(args.model) != {m["key"] for m in models}:
        parser.error("Model is absent from the study snapshot")
    manifest = defaultdict(dict)
    for key, tid, rep_split, rep, correct, status, _exception in json.loads((ROOT / "webapp/src/data/study-scores.json").read_bytes())[1:]:
        if (tid, rep) in manifest[key]:
            raise ValueError(f"Duplicate score in manifest for {key}/{tid}/{rep}")
        manifest[key][tid, rep] = (rep_split, correct, status)
    patients = json.loads((ROOT / "data/synthetic/cohort.json").read_bytes())["patients"]
    rr = ranges()
    charts = {p["mrn"]: {r["id"]: r for r in resources(p, rr)} for p in patients}
    tok, cur = token(), local_cursor()
    hosted = {r["id"]: r["eval_mrn"] for r in api(f"SELECT t.id,t.eval_mrn FROM {SCHEMA}.tasks t JOIN {SCHEMA}.synthetic_cohort c ON c.mrn=t.eval_mrn", tok, True)}
    if any(mrn not in charts or tasks[tid]["eval_MRN"] != mrn for tid, mrn in hosted.items()):
        raise ValueError("Hosted synthetic chart membership differs from local tasks")
    for model in models:
        key = model["key"]
        available = load_series(key, tasks)
        records = {pair: available[pair] for pair in manifest[key]}
        if any((r["split"], r["correct"], r["status"]) != manifest[key][pair] for pair, r in records.items()):
            raise ValueError(f"Archived trajectories differ from the per-run score export for {key}")
        if len(records) != model["n"] or sum(r["correct"] for r in records.values()) != model["passed"]:
            raise ValueError(f"Regenerate snapshot for {key}")
        desired = {f"{key}:{tid}:{rep}": r for (tid, rep), r in records.items() if tid in hosted}
        query = cur.mogrify(f"SELECT id,correct FROM {SCHEMA}.runs WHERE source=%s", (key,))
        existing = {r["id"]: r["correct"] for r in api(query, tok, True)}
        if any(rid not in desired or desired[rid]["correct"] != verdict for rid, verdict in existing.items()):
            raise ValueError(f"Existing hosted scores conflict for {key}")
        additions = sorted(desired.keys() - existing.keys())
        counts = Counter()
        for start in range(0, len(additions), 50):
            sql = ["BEGIN;", f"SET LOCAL search_path TO {SCHEMA};"]
            m = registry.get(key, {})
            sql.append(cur.mogrify(MODEL_SQL, (key, labels[key], m.get("group", "frontier"), m.get("openrouter_id"), m.get("published_sr"))))
            for rid in additions[start:start + 50]:
                r = desired[rid]
                mrn = hosted[r["task_id"]]
                # The effort experiments publish strict outcomes and leave replay review to the existing panel.
                p = (dict(evidence="score_only", steps=[], result=None) if key in NEON_EFFORTS or key == HAIKU_MEDIUM
                     else project(r, mrn, charts[mrn]))
                if STANFORD_MRN.search(json.dumps(p)):
                    p.update(evidence="score_only", steps=[], result=None)
                counts[p["evidence"]] += 1
                totals = r["totals"]
                finished = r.get("finished_at")
                sql.append(cur.mogrify("""INSERT INTO runs
                    (id, source, model_key, model, task_id, run, split, status, correct, result, prompt_tokens,
                    completion_tokens, cost_usd, n_steps, wall_s, evidence, model_params, finished_at, release_id)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s);""",
                    (rid, key, key, r["model"], r["task_id"], r["run"], r["split"], r["status"], r["correct"], p["result"],
                     totals["prompt_tokens"], totals["completion_tokens"], totals["cost_usd"],
                     len(p["steps"]) if p["evidence"] != "score_only" else None, r["wall_s"], p["evidence"],
                     Jsonb(r.get("model_params", {})), datetime.fromtimestamp(finished, timezone.utc) if finished else None,
                     "frozen-study-comparison-v1")))
                for i, s in enumerate(p["steps"]):
                    sql.append(cur.mogrify("""INSERT INTO steps
                        (run_id,idx,round,action,model_output,url,payload,fhir_ok,read_ids)
                        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s);""",
                        (rid, i, s["round"], s["action"], s["model_output"], s["url"],
                         Jsonb(s["payload"]) if s["payload"] is not None else None, s["fhir_ok"], s["read_ids"])))
            sql.append("COMMIT;" if args.apply else "ROLLBACK;")
            api("\n".join(sql), tok)
        print(key, len(existing), "existing;", dict(counts), "added" if args.apply else "rehearsed", flush=True)
        if args.apply and {r["id"]: r["correct"] for r in api(query, tok, True)} != {rid: r["correct"] for rid,r in desired.items()}:
            raise ValueError(f"Hosted verification failed for {key}")


if __name__ == "__main__":
    main()
