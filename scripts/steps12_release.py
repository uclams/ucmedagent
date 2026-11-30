"""Verify the Nov 27 delivery, generate its aggregate, and prepare private review data.

Run from the repository root with .venv/bin/python -m scripts.steps12_release.
The source archive stays under ignored medagent/. Only the aggregate is tracked.
"""
import argparse
import csv
import hashlib
import io
import json
import os
import re
import tempfile
import zipfile
from collections import Counter
from datetime import datetime, timezone
from decimal import Decimal
from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from scripts.export_web import GET_PREFIX, GET_SUFFIX
from scripts.synth_patients import ranges, resources
from ucla.agent_loop import FHIR_API_BASE
from ucla.refsol_loader import grade, refsol, results_from_history

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "medagent/steps12_runs_Nov27.zip"
# The exported medication payloads and terminal answers were inspected for this specific delivery.
SHA256 = "5852a86025e07ce3cd10d7735c44884eb722247c9e8d382b4182b85b476f0298"
DATA = ROOT / "webapp/src/data"
MODELS = ("fable-5.2", "opus-5.5", "gemini-4-neon", "gpt-6.2-astra", "gpt-4o", "gpt-6.2-sol", "nemotron-3-super")
SPLITS = ("new_patient", "reworded")
LEVELS = ("level1_format_fix", "level2_plus_synonyms", "level3_orders_only")
RELEASE = "steps12-2026-11-27"


def need(condition, message):
    if not condition:
        raise ValueError(message)


def atomic(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as f:
        f.write(content)
    os.replace(f.name, path)


def key(row):
    return row["task_id"], row["run"]


def cost(rows):
    return sum((Decimal(str(r["totals"]["cost_usd"])) for r in rows), Decimal(0))


def sensitivity(row, level):
    history = []
    for item in row["history"]:
        content = item["content"]
        if item["role"] == "agent" and content.startswith("POST ") and "\n" in content:
            head, body = content.split("\n", 1)
            try:
                payload = json.loads(body)
            except ValueError:
                payload = {}
            for d in payload.get("dosageInstruction", []):
                route = d.get("route")
                if isinstance(route, dict) and isinstance(route.get("text"), str):
                    route = route["text"]
                if level >= 2 and isinstance(route, str):
                    val = route.strip().lower()
                    if val in {"intravenous", "intravenous infusion", "iv"}:
                        route = "IV"
                    elif val in {"oral", "po", "by mouth"}:
                        route = "oral"
                if route is not None:
                    d["route"] = route
            if payload:
                content = head + "\n" + json.dumps(payload)
        history.append({"role": item["role"], "content": content})
    result = row["result"]
    if level == 3:
        finished = row["status"] == "completed" and row["steps"] and row["steps"][-1]["action"] == "FINISH"
        result = "[]" if finished and result is not None else None
    return results_from_history(history, result, row["status"])


def project(row, mrn, chart):
    """Publish action-level evidence only. No source histories, server envelopes, or agent reasoning."""
    meta = {k: row[k] for k in ("model_key", "task_id", "run", "status", "correct", "split", "totals", "wall_s")}
    baseline = {**meta, "evidence": "score_only", "result": None, "steps": []}
    steps = []
    for s in row["steps"]:
        a, url, body = s["action"], s.get("url"), s.get("payload")
        step = {"round": s["round"], "action": a, "read_ids": [], "url": url, "payload": None,
                "fhir_ok": s.get("fhir_ok"), "model_output": ""}
        if a in ("GET", "POST"):
            if not url or not url.startswith(FHIR_API_BASE) or re.search(r"[\s#]", url):
                return baseline
            target = urlsplit(url)
            kind = target.path.rsplit("/", 1)[-1]
            if a == "GET":
                env = s.get("env_response") or ""
                params = parse_qs(target.query, keep_blank_values=True)
                scoped = params.get("identifier" if kind == "Patient" else "patient", [])
                if not (s.get("fhir_ok") is True and scoped and all(v in (mrn, "Patient/" + mrn) for v in scoped)
                        and env.startswith(GET_PREFIX) and env.endswith(GET_SUFFIX)):
                    return baseline
                bundle = json.loads(env[len(GET_PREFIX):-len(GET_SUFFIX)])
                if bundle.get("resourceType") != "Bundle" or kind not in ("Observation", "Patient", "MedicationRequest"):
                    return baseline
                for entry in bundle.get("entry", []):
                    record = entry["resource"]
                    trusted = chart.get(record.get("id"))
                    if not trusted or record.get("resourceType") != kind:
                        return baseline
                    # HAPI adds generated narrative and server metadata. Neither is exported.
                    if any(record.get(k) != trusted.get(k) for k in (record.keys() | trusted.keys()) - {"meta", "text"}):
                        return baseline
                    step["read_ids"].append(f"{kind}/{record['id']}")
                step["model_output"] = "GET " + url
            else:
                if kind not in ("MedicationRequest", "ServiceRequest") or not isinstance(body, dict) or body.get("resourceType") != kind or body.get("subject") != {"reference": "Patient/" + mrn}:
                    return baseline
                if not (s.get("env_response") or "").startswith("POST request accepted"):
                    return baseline
                step["payload"] = body
                step["model_output"] = "POST " + url
        elif a == "FINISH" and row["result"] is not None:
            step["model_output"] = "FINISH(" + row["result"] + ")"
        else:
            return baseline
        steps.append(step)
    if not steps or steps[-1]["action"] != "FINISH":
        return baseline
    return {**meta, "evidence": "synthetic_replay", "result": row["result"], "steps": steps}


def merge_local(groups):
    # Preflight all conflicts before writing any file. Reruns resume after any interrupted write.
    changes = {}
    for model, rows in groups.items():
        path = ROOT / "outputs/runs" / (model + ".jsonl")
        previous = path.read_text() if path.exists() else ""
        known = {key(r): r for r in map(json.loads, previous.splitlines())}
        new = []
        for row in rows:
            if key(row) in known:
                need(known[key(row)] == row, f"Conflicting local run for {model} {key(row)}")
            else:
                new.append(json.dumps(row, ensure_ascii=False))
        if new:
            changes[path] = previous.rstrip("\n") + ("\n" if previous else "") + "\n".join(new) + "\n"
    for path, content in changes.items():
        atomic(path, content)


def scheduler_snapshot():
    files = sorted((ROOT / "outputs/free-scheduler/runs").glob("*/*.json"))
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    splits, passed, models, patients = Counter(), Counter(), set(), set()
    seen = set()
    total = Decimal(0)
    for f in files:
        r = json.loads(f.read_text())
        identity = (r["model"], r["task_id"], r["run"])
        need(identity not in seen and isinstance(r.get("correct"), bool) and r["status"] != "model_error", "Invalid free-series outcome")
        seen.add(identity)
        splits[r["split"]] += 1
        passed[r["split"]] += int(r["correct"])
        models.add(r["model"])
        patients.add(r["eval_MRN"])
        total += cost([r])
    need(set(splits) <= {"new_patient", "novel", "supplemental_glucose"} and files, "Unrecognized free-run cohort")
    return dict(as_of=stamp, splits=dict(splits), passed=dict(passed), total=len(files), models=len(models), patients=len(patients), cost_usd=float(total))


def build():
    need(hashlib.sha256(ARCHIVE.read_bytes()).hexdigest() == SHA256, "Source differs from reviewed Nov 27 archive")
    labels = json.loads((ROOT / "ucla/models.json").read_text())
    frozen = {t["id"]: t for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text()) if t.get("split") in SPLITS}
    patients = json.loads((ROOT / "data/synthetic/cohort.json").read_text())["patients"]
    rr = ranges()
    charts = {p["mrn"]: {r["id"]: r for r in resources(p, rr)} for p in patients}
    summary, groups, hosted = [], {}, []
    trial_rows, retries, main_cost = [], [], Decimal(0)
    with zipfile.ZipFile(ARCHIVE) as z:
        tasks = json.loads(z.read("data/derived/steps12_tasks.json"))
        need(len(tasks) == len(frozen) == 60 and all(frozen[t["id"]] == t for t in tasks), "Frozen task mismatch")
        fixes = list(csv.DictReader(io.StringIO(z.read("data/derived/route_fix_results.csv").decode())))
        check = {(r["model"], r["task_id"], int(r["run"])): r for r in fixes}
        need(len(check) == len(fixes) == 252, "Unexpected sensitivity coverage")
        # One frozen local FHIR snapshot per URL. No new model requests.
        refsol().send_get_request = lru_cache(None)(refsol().send_get_request)
        for model in MODELS:
            def rows(name):
                return list(map(json.loads, z.read("outputs/runs/" + name).splitlines()))
            raw = rows(model + ".jsonl")
            trial_rows.extend(rows("trial/" + model + ".trial.jsonl"))
            terminal = [r for r in raw if r["status"] != "model_error"]
            need(len(terminal) == 180 and {key(r) for r in terminal} == {(t, i) for t in frozen for i in (1, 2, 3)}, f"Incomplete {model}")
            attempts = [r for r in raw if r["status"] == "model_error"]
            retries.extend(attempts)
            main_cost += cost(raw)
            groups[model] = terminal
            success = Counter()
            repeated = Counter()
            levels = Counter()
            for r in terminal:
                task = frozen[r["task_id"]]
                need(r["model_key"] == model and r["model"] == labels[model]["openrouter_id"] and r["split"] == task["split"], "Mislabeled row")
                strict = grade(task, results_from_history(r["history"], r.get("result"), r["status"]), FHIR_API_BASE)["correct"]
                need(strict == r["correct"], f"Strict mismatch {model} {key(r)}")
                success[task["split"]] += int(strict)
                repeated[task["id"]] += int(strict)
                alt = check.get((model, *key(r)))
                if task["base_type"] in ("task5", "task9"):
                    need(alt and (alt["strict_regrade"] == "True") == strict, "Sensitivity strict mismatch")
                    for level, field in enumerate(LEVELS, 1):
                        v = grade(task, sensitivity(r, level), FHIR_API_BASE)["correct"]
                        need(v == (alt[field] == "True"), f"Sensitivity mismatch {field} {model} {key(r)}")
                        levels[field] += int(v)
                else:
                    need(alt is None, "Sensitivity row outside Mg/K")
                    for field in LEVELS:
                        levels[field] += int(strict)
                mrn = task.get("eval_MRN")
                if mrn in charts:
                    hosted.append(project(r, mrn, charts[mrn]))
            s1, s2 = (success[s] for s in SPLITS)
            all_three = [sum(repeated[t] == 3 for t in frozen if frozen[t]["split"] == s) for s in SPLITS]
            summary.append(dict(model=model, label=labels[model]["label"], step1=s1, step2=s2, strict=s1+s2,
                                route_format=levels[LEVELS[0]], route_synonyms=levels[LEVELS[1]], orders_only=levels[LEVELS[2]],
                                step1_all_three=all_three[0], step2_all_three=all_three[1], cost_usd=float(cost(raw))))
    need(len(hosted) == 126 and len({x["task_id"] for x in hosted}) == 6, "Hosted subset changed")
    out = dict(release=RELEASE, date="2026-11-27", models=summary, tasks_per_step=30, repeats=3, scored=sum(map(len, groups.values())),
               sensitivity_runs=len(check), retry_attempts=len(retries), retry_usd=float(cost(retries)),
               main_usd=float(main_cost), trial_runs=len(trial_rows), trial_usd=float(cost(trial_rows)), total_usd=float(main_cost+cost(trial_rows)),
               hosted_scores=len(hosted), replays=sum(r["evidence"] == "synthetic_replay" for r in hosted))
    return out, hosted, groups


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--merge-local", action="store_true")
    p.add_argument("--snapshot-free", action="store_true")
    a = p.parse_args()
    summary, hosted, groups = build()
    atomic(DATA / "steps12.json", json.dumps(summary, indent=2) + "\n")
    atomic(ROOT / "medagent/hosted-review.json", json.dumps(hosted))
    if a.merge_local:
        merge_local(groups)
    if a.snapshot_free:
        atomic(DATA / "free-progress.json", json.dumps(scheduler_snapshot(), indent=2) + "\n")
    print(f"{summary['scored']} strict scores; {3 * summary['sensitivity_runs']} sensitivity scores; {len(hosted)} hosted candidates ({summary['replays']} replays)")


if __name__ == "__main__":
    main()
