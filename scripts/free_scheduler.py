"""Run zero-price OpenRouter models against the local synthetic MedAgentBench charts."""
from __future__ import annotations

import argparse
import concurrent.futures as futures
import fcntl
import hashlib
import json
import os
import sqlite3
import sys
import threading
import time
from collections import Counter, defaultdict, deque
from dataclasses import asdict
from datetime import timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from ucla.agent_loop import ContextLimit, FHIR_API_BASE, run_case
from ucla.refsol_loader import grade, results_from_history

API = "https://openrouter.ai/api/v1"
OUT = ROOT / "outputs/free-scheduler"
READ_TYPES = {"Patient", "Observation", "Condition", "Procedure", "MedicationRequest", "Encounter"}
PARAMS = {"patient", "subject", "identifier", "code", "date", "category", "status", "_count",
          "_sort", "_format", "birthdate", "family", "given", "gender", "name", "encounter"}
GRADE_LOCK = threading.Lock()  # refsol captures stdout while grading


def case_list():
    patients = [p["mrn"] for p in json.loads((ROOT / "data/synthetic/cohort.json").read_text())["patients"]]
    tasks = json.loads((ROOT / "ucla/tasks/ucla_tasks_v1.json").read_text())
    groups = defaultdict(deque)
    for task in tasks:
        if task.get("eval_MRN") in patients:
            groups[task["eval_MRN"]].append(task)
    template = next(t for t in tasks if t["id"] == "task7_u24")
    for mrn in sorted(patients)[:50]:
        if not any(t["id"].startswith("task7_") for t in groups[mrn]):
            groups[mrn].append(dict(template, id=f"task7_free_{mrn}", eval_MRN=mrn,
                                    instruction=template["instruction"].replace(template["eval_MRN"], mrn),
                                    split="supplemental_glucose"))
    cases = []
    while any(groups.values()):
        for mrn in sorted(groups):
            if groups[mrn]:
                cases.append(groups[mrn].popleft())
    return cases


def synthetic_read(url, mrn):
    """Only forward benchmark reads scoped to this synthetic chart; never follow redirects."""
    base, target = urlsplit(FHIR_API_BASE), urlsplit(url)
    path = target.path.removeprefix(base.path.rstrip("/") + "/").split("/")
    if ((base.scheme, base.netloc) != (target.scheme, target.netloc)
            or not target.path.startswith(base.path.rstrip("/") + "/")
            or path[0] not in READ_TYPES or target.fragment):
        return {"error": "Use the task's FHIR endpoint."}
    direct = path == ["Patient", mrn]
    pairs = parse_qsl(target.query, keep_blank_values=True)
    if any(k not in PARAMS for k, _ in pairs) or (len(path) != 1 and not direct):
        return {"error": "Unsupported FHIR request."}
    if not direct:
        keys = {"identifier"} if path[0] == "Patient" else {"patient", "subject"}
        scoped = [v for k, v in pairs if k in keys]
        if not scoped and path[0] == "Patient":
            pairs.append(("identifier", mrn))
        elif not scoped or any(v not in (mrn, "Patient/" + mrn) for v in scoped):
            return {"error": "Query the patient in this task."}
    response = requests.get(FHIR_API_BASE.rstrip("/") + "/" + "/".join(path), params=pairs,
                            timeout=20, allow_redirects=False)
    if response.status_code >= 500:
        raise RuntimeError("FHIR service unavailable")
    if response.status_code != 200:
        return {"error": f"FHIR HTTP {response.status_code}"}
    data = response.json()
    rows = [data] if direct else [e["resource"] for e in data.get("entry", [])]
    if not direct and data.get("resourceType") != "Bundle":
        return {"error": "Unexpected FHIR response."}
    for row in rows:
        if row.get("resourceType") != path[0] or (row.get("id") != mrn if path[0] == "Patient"
                else row.get("subject", {}).get("reference") != "Patient/" + mrn):
            return {"error": "Response outside the assigned chart."}
    return {"data": json.dumps(data), "status_code": 200}


def free_models(catalog):
    return sorted(m["id"] for m in catalog if m["id"].endswith(":free")
                  and "text" in m.get("architecture", {}).get("output_modalities", [])
                  and all(k in m["pricing"] for k in ("prompt", "completion"))
                  and all(float(v) == 0 for v in m["pricing"].values()))


def retry_seconds(headers, now):
    hint = headers.get("Retry-After", "")
    try:
        delay = float(hint)
    except ValueError:
        try:
            delay = parsedate_to_datetime(hint).astimezone(timezone.utc).timestamp() - now
        except (ValueError, TypeError, OverflowError):
            delay = 0
    reset = float(headers.get("X-RateLimit-Reset", 0) or 0)
    if reset > 1e12:
        reset /= 1000
    return max(1, delay, reset - now)


class State:
    def __init__(self, root, hourly):
        self.root, self.hourly = root, hourly
        self.lock = threading.RLock()
        self.admission = threading.Lock()
        self.db = sqlite3.connect(root / "scheduler.db", check_same_thread=False, isolation_level=None)
        self.db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS calls (ts REAL);
            CREATE INDEX IF NOT EXISTS call_time ON calls(ts);
            CREATE TABLE IF NOT EXISTS pauses (scope TEXT PRIMARY KEY, until REAL);
            CREATE TABLE IF NOT EXISTS turns (job TEXT, history TEXT, answer TEXT, PRIMARY KEY(job,history));
            CREATE TABLE IF NOT EXISTS reads (job TEXT, url TEXT, response TEXT, PRIMARY KEY(job,url));
            CREATE TABLE IF NOT EXISTS jobs (job TEXT PRIMARY KEY, tried REAL, done INTEGER DEFAULT 0);
        """)
        self.remaining = 0
        self.refresh = 0
        self.auth = {"Authorization": "Bearer " + os.environ["OPENROUTER_API_KEY"]}

    def pause(self, scope, seconds):
        with self.lock:
            self.db.execute("INSERT INTO pauses VALUES (?,?) ON CONFLICT(scope) DO UPDATE SET until=max(until,excluded.until)",
                            (scope, time.time() + seconds))

    def until(self, scope):
        with self.lock:
            return self.db.execute("SELECT coalesce(max(until),0) FROM pauses WHERE scope IN ('*',?)",
                                   (scope,)).fetchone()[0]

    def acquire(self, model):
        # Queue waiting clients behind one timer instead of racing for every permit.
        with self.admission:
            self._wait_for_slot(model)

    def _wait_for_slot(self, model):
        while True:
            with self.lock:
                now = time.time()
                if self.until(model) > now:
                    raise RuntimeError("cooldown")
                if now >= self.refresh:
                    r = requests.get(API + "/key", headers=self.auth, timeout=15)
                    r.raise_for_status()
                    quota = r.json()["data"]["free_model_daily_requests"]
                    self.remaining = quota["remaining"]
                    self.refresh = min(now + 300, (int(now // 86400) + 1) * 86400 + 1)
                if self.remaining <= 0:
                    self.pause("*", self.refresh - now)
                    raise RuntimeError("daily quota exhausted")
                delay = 0
                for window, limit in [(60, 20), (3600, self.hourly)]:
                    if limit:
                        count, oldest = self.db.execute("SELECT count(*),min(ts) FROM calls WHERE ts>?",
                                                        (now-window,)).fetchone()
                        if count >= limit:
                            delay = max(delay, oldest + window - now)
                last = self.db.execute("SELECT max(ts) FROM calls").fetchone()[0] or 0
                delay = max(delay, last + 3 - now)
                if delay <= 0:
                    self.db.execute("INSERT INTO calls VALUES (?)", (now,))
                    self.remaining -= 1
                    return
            time.sleep(min(delay + 0.02, 5))


class FreeClient:
    def __init__(self, state, model, job):
        self.state, self.model, self.job = state, model, job
        self.params = {"temperature": 0, "provider": {"max_price": {"prompt": 0, "completion": 0}}}

    def chat(self, history):
        s = self.state
        key = hashlib.sha256(json.dumps(history).encode()).hexdigest()
        with s.lock:
            hit = s.db.execute("SELECT answer FROM turns WHERE job=? AND history=?", (self.job, key)).fetchone()
        if hit:
            return json.loads(hit[0])
        s.acquire(self.model)
        started = time.time()
        messages = [dict(role="assistant" if m["role"] == "agent" else "user", content=m["content"]) for m in history]
        r = requests.post(API + "/chat/completions", headers=s.auth, timeout=(10, 150),
                          json=dict(model=self.model, messages=messages, **self.params))
        data = r.json()
        if not r.ok or data.get("error"):
            error = data.get("error") or {}
            code = int(error.get("code") or r.status_code)
            if code == 400 and "context" in str(error.get("message", "")).lower():
                raise ContextLimit("Context length exceeded")
            metadata = error.get("metadata") or {}
            upstream = metadata.get("provider_name") or metadata.get("provider_code")
            platform = code in (401, 402) or (code == 429 and not upstream)
            delay = retry_seconds(r.headers, time.time())
            if delay <= 1:
                delay = 60 if code in (429, 503) else 300
            s.pause("*" if platform else self.model, delay)
            raise RuntimeError(f"OpenRouter HTTP {code}; retry after {delay:.0f}s")
        usage = data["usage"]
        if usage.get("cost") != 0:
            s.pause("*", 86400)
            raise RuntimeError("Unexpected or unavailable billing for a free endpoint")
        choice = data["choices"][0]
        if choice.get("finish_reason") == "error":
            raise RuntimeError("Provider generation error")
        answer = (choice["message"].get("content") or "", dict(prompt_tokens=usage["prompt_tokens"],
                  completion_tokens=usage["completion_tokens"], cost_usd=0, latency_s=time.time()-started))
        with s.lock:
            s.db.execute("INSERT OR REPLACE INTO turns VALUES (?,?,?)", (self.job, key, json.dumps(answer)))
        return answer


def job_key(model, task, run):
    return json.dumps([model, task["id"], run], separators=(",", ":"))


def execute(state, model, task, run):
    job = job_key(model, task, run)
    folder = state.root / "runs" / model.replace("/", "--")
    path = folder / f"{task['id']}.{run}.json"
    if not path.exists():
        client = FreeClient(state, model, job)
        mrn = task["eval_MRN"]
        if "data" not in synthetic_read(FHIR_API_BASE + "Patient/" + mrn, mrn):
            raise RuntimeError("Assigned synthetic chart is unavailable")
        def read_fhir(url):
            # Bundle ids and timestamps can change across GETs. Replay the exact observation
            # so earlier chat turns retain their history hashes after a restart.
            with state.lock:
                cached = state.db.execute("SELECT response FROM reads WHERE job=? AND url=?", (job, url)).fetchone()
            if cached:
                return json.loads(cached[0])
            response = synthetic_read(url, mrn)
            with state.lock:
                state.db.execute("INSERT OR REPLACE INTO reads VALUES (?,?,?)", (job, url, json.dumps(response)))
            return response

        tr = run_case(task, client, run, read_fhir=read_fhir)
        if tr.status in ("model_error", "task_error"):
            raise RuntimeError(tr.steps[-1].model_error if tr.status == "model_error" else "FHIR task error")
        with GRADE_LOCK:
            result = grade(task, results_from_history(tr.history, tr.result, tr.status), FHIR_API_BASE)
        if "grader exception:" in result["grader_log"]:
            raise RuntimeError("Reference grader unavailable")
        rec = dict(asdict(tr), **result, totals=tr.totals(), model_key=model.replace("/", "--"),
                   split=task["split"], eval_MRN=mrn, finished_at=time.time())
        folder.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(rec) + "\n")
        tmp.replace(path)
    with state.lock, state.db:
        state.db.execute("UPDATE jobs SET done=1 WHERE job=?", (job,))
        state.db.execute("DELETE FROM turns WHERE job=?", (job,))
        state.db.execute("DELETE FROM reads WHERE job=?", (job,))
    print("saved", model, task["id"], run, flush=True)


def serve(args):
    OUT.mkdir(parents=True, exist_ok=True)
    guard = (OUT / "worker.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    state = State(OUT, args.hourly)
    cases = case_list()
    active, models, refreshed = {}, [], 0
    with futures.ThreadPoolExecutor(args.workers) as pool:
        while True:
            now = time.time()
            if now >= refreshed:
                refreshed = now + 60
                try:
                    r = requests.get(API + "/models", timeout=20)
                    r.raise_for_status()
                    models = free_models(r.json()["data"])
                    refreshed = now + 3600
                    print(f"catalog: {len(models)} free models, {len(cases)} cases", flush=True)
                except (requests.RequestException, ValueError, KeyError) as err:
                    print("catalog unavailable:", type(err).__name__, flush=True)
                    models = []
            for job, (future, model) in list(active.items()):
                if future.done():
                    del active[job]
                    try:
                        future.result()
                    except Exception as err:
                        print("deferred", model, str(err)[:180], flush=True)
                        state.pause(model, 30)
                        state.pause(job, 120)
            # Share available worker slots across endpoints, including newly listed models.
            ready = [m for m in models if state.until(m) <= now]
            if not ready or len(active) >= args.workers:
                time.sleep(2 if active else 30)
                continue
            with state.lock:
                rows = state.db.execute("SELECT job,tried,done FROM jobs").fetchall()
                checkpoints = {row[0] for row in state.db.execute("SELECT DISTINCT job FROM turns")}
                deferred = {row[0] for row in state.db.execute("SELECT scope FROM pauses WHERE until>?", (now,))}
                state.db.execute("DELETE FROM pauses WHERE until<=?", (now,))
            tried, last = {}, defaultdict(float)
            for job, stamp, done in rows:
                model, task_id, run = json.loads(job)
                tried[model, task_id, run] = (stamp, done)
                last[model] = max(last[model], stamp)
            load = Counter(model for _, model in active.values())
            for model in sorted(ready, key=lambda m: (load[m], last[m])):
                if len(active) >= args.workers:
                    break
                offset = int(hashlib.sha256(model.encode()).hexdigest()[:8], 16) % len(cases)
                order = cases[offset:] + cases[:offset]
                run = 1
                while all(tried.get((model, c["id"], run), (0, False))[1] for c in order):
                    run += 1
                todo = [c for c in order if not tried.get((model, c["id"], run), (0, False))[1]]
                todo = [c for c in todo if job_key(model, c, run) not in deferred and job_key(model, c, run) not in active]
                if not todo:
                    continue
                task = min(todo, key=lambda c: (job_key(model, c, run) not in checkpoints,
                                                tried.get((model, c["id"], run), (0, False))[0]))
                job = job_key(model, task, run)
                with state.lock:
                    state.db.execute("INSERT INTO jobs(job,tried) VALUES (?,?) ON CONFLICT(job) DO UPDATE SET tried=excluded.tried",
                                     (job, now))
                active[job] = (pool.submit(execute, state, model, task, run), model)
            time.sleep(2 if active else 30)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workers", type=int, default=12)
    parser.add_argument("--hourly", type=int, default=0, help="additional shared hourly request ceiling (0: no additional ceiling)")
    args = parser.parse_args()
    if args.workers < 1 or args.hourly < 0:
        parser.error("workers must be positive and hourly must be nonnegative")
    serve(args)
