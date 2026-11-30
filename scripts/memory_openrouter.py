"""Run the Llama/Gemma paired memory replication. Private records never enter the review importer."""
import argparse
import concurrent.futures
import fcntl
import json
import random
import re
import threading
import time
from collections import Counter
from dataclasses import asdict
from urllib.parse import urlsplit

from scripts.memory_experiment import (ARMS, REPS, ROOT, SEED, TRAINER, checked_plan, digest, lesson_ok, read,
                                      save, select_failure_examples, tasks)
from scripts.memory_router_client import Ledger, MeteredClient
from scripts.study_results import load_series
from ucla.agent_loop import FHIR_API_BASE, _SEND_GET, build_prompt, run_case
from ucla.refsol_loader import grade, refsol, results_from_history, ucla_graders

STUDY = "ucla-memory-v1-openrouter"
PRIVATE = ROOT / "outputs/raw" / STUDY
RECEIPT = ROOT / "ucla/experiments" / (STUDY + "-banks.json")
MODELS = ("llama-3.3-70b", "gemma-4-26b")
CONFIG = read(ROOT / "ucla/models.json")
GRADE_LOCK = threading.Lock()


def derive_lessons(key, cases, plan, ledger, workers):
    archive = load_series(key, {tid: cases[tid] for tid in plan["training"]})
    def archived(tid, rep):
        row = archive[tid, rep]
        if row["model"] != CONFIG[key]["openrouter_id"] or row["model_params"] != CONFIG[key]["params"]:
            raise ValueError(f"Training model configuration differs for {key}/{tid}/{rep}")
        return row
    examples = select_failure_examples(cases, plan, archived)
    def write_one(tid):
        example = examples[tid]
        path = PRIVATE / key / "lessons" / (tid + ".json")
        source = dict(task=tid, repetition=example["rep"], model=key, plan_hash=digest(plan),
                      evidence_hash=digest(example), trainer_hash=digest(TRAINER))
        if path.exists():
            cached = read(path)
            if any(cached.get(k) != v for k, v in source.items()):
                raise ValueError("Training evidence differs from saved lesson")
            return cached
        packet = re.sub(r"\bS\d{7}\b", "[patient]", json.dumps(example, ensure_ascii=False))
        usage, lesson = [], None
        for attempt in range(2):
            prompt = packet + ("\nReturn only the required JSON. Remove all identifiers and numeric literals." if attempt else "")
            client = MeteredClient(ledger, key, CONFIG[key], f"{key}/learn/{tid}/{attempt}", "learn", TRAINER)
            answer, bill = client.chat([{"role": "user", "content": prompt}])
            usage.append(bill)
            candidate = re.fullmatch(r"```(?:json)?\s*(.*?)\s*```", answer.strip(), re.S | re.I)
            try:
                lesson = json.loads(candidate[1] if candidate else answer.strip()).get("lesson")
            except (ValueError, AttributeError):
                lesson = None
            if lesson_ok(lesson):
                break
        entry = dict(**source, lesson=lesson.strip() if lesson_ok(lesson) else None, usage=usage)
        save(path, entry)
        return entry
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        entries = list(pool.map(write_one, sorted(examples)))
    lessons = list(dict.fromkeys(e["lesson"] for e in entries if e["lesson"]))
    if not lessons:
        raise ValueError(f"{key} generated no usable lessons")
    bank = dict(model=key, plan_hash=digest(plan), trainer_hash=digest(TRAINER), lessons=lessons,
                sources=[{k: e[k] for k in ("task", "repetition", "evidence_hash", "lesson")} for e in entries])
    path = PRIVATE / key / "bank.json"
    if path.exists() and read(path) != bank:
        raise ValueError("Previously frozen bank differs")
    save(path, bank)
    print(f"{key}: {len(lessons)} frozen lessons from {len(entries)} eligible cases", flush=True)
    return bank


def bank_receipt(banks, plan):
    return dict(study=STUDY, plan_hash=digest(plan), models={m: dict(bank_sha256=digest(b),
                lessons=len(b["lessons"]), examples=[[s["task"], s["repetition"]] for s in b["sources"]])
                for m, b in banks.items()})


def frozen_banks(plan):
    banks = {m: read(PRIVATE / m / "bank.json") for m in MODELS}
    if bank_receipt(banks, plan) != read(RECEIPT):
        raise ValueError("Frozen bank receipts differ")
    for m, b in banks.items():
        sources = b["sources"]
        if (b["model"] != m or b["plan_hash"] != digest(plan) or b["trainer_hash"] != digest(TRAINER)
                or not b["lessons"] or not all(lesson_ok(s) for s in b["lessons"])
                or any(s["task"] not in plan["training"] for s in sources)
                or b["lessons"] != list(dict.fromkeys(s["lesson"] for s in sources if s["lesson"]))):
            raise ValueError("Bank provenance or training split differs")
    return banks


def jobs(plan):
    blocks = [(m, tid, rep) for m in MODELS for tid in plan["held_out"] for rep in REPS]
    rng = random.Random(SEED)
    rng.shuffle(blocks)
    for model, tid, rep in blocks:
        arms = list(ARMS)
        rng.shuffle(arms)
        for arm in arms:
            yield model, tid, rep, arm


def conditions(plan, banks):
    settings = {}
    for m, bank in banks.items():
        for arm in ARMS:
            system = "" if arm == "baseline" else "<memory>\n" + "\n".join("- " + s for s in bank["lessons"]) + "\n</memory>"
            meta = dict(study=STUDY, arm=arm, plan_hash=digest(plan), bank_hash=digest(bank), prompt_hash=digest(system))
            settings[m, arm] = system, meta
    return settings


def run_file(key, tid, rep, arm):
    return PRIVATE / key / "evaluation" / arm / f"{tid}.{rep}.json"


def chart_get(url):
    # A model can propose any string; only the local sandbox is a study chart.
    try:
        parsed = urlsplit(url)
        base = urlsplit(FHIR_API_BASE)
        allowed = {base.hostname}
        if base.hostname in ("localhost", "127.0.0.1"):
            allowed.update(("localhost", "127.0.0.1"))
        if parsed.scheme and (parsed.scheme != base.scheme or parsed.hostname not in allowed
                              or parsed.port != base.port or not parsed.path.startswith(base.path)):
            return {"error": "URL is outside the study FHIR service"}
    except ValueError:
        return {"error": "Invalid FHIR URL"}
    return _SEND_GET(url)


def validate_run(row, job, case, meta):
    m, tid, rep, arm = job
    if (row["experiment"] != meta or (row["model_key"], row["model"], row["task_id"], row["run"]) !=
            (m, CONFIG[m]["openrouter_id"], tid, rep) or row["split"] != case["split"] or
            row["history"][0]["content"] != build_prompt(case) or not isinstance(row["correct"], bool)
            or row["status"] in ("model_error", "task_error")):
        raise ValueError(f"Stored trajectory differs from experiment: {job}")


def score(case, history, result, status):
    with GRADE_LOCK:
        return grade(case, results_from_history(history, result, status), FHIR_API_BASE)


def run_all(cases, plan, ledger, workers, *, selected=None):
    schedule = list(jobs(plan))
    if selected is not None:
        if not selected or not set(selected) <= set(schedule):
            raise ValueError("Selected run is outside the frozen schedule")
        schedule = [job for job in schedule if job in selected]
    settings = conditions(plan, frozen_banks(plan))
    refsol()
    ucla_graders()
    def one(job):
        key, tid, rep, arm = job
        path = run_file(*job)
        case, (system, meta) = cases[tid], settings[key, arm]
        if path.exists():
            validate_run(read(path), job, case, meta)
            return "kept"
        if ledger.stop.is_set():
            return "skipped"
        for attempt in range(3):
            start = time.time()
            client = MeteredClient(ledger, key, CONFIG[key], f"{key}/{tid}/{rep}/{arm}", arm, system)
            tr = run_case(case, client, rep, read_fhir=chart_get)
            if tr.status in ("model_error", "task_error"):
                save(PRIVATE / key / "attempts" / f"{tid}.{rep}.{arm}.{time.time_ns()}.json", dict(**asdict(tr), experiment=meta))
                if ledger.stop.is_set():
                    break
                time.sleep(2**attempt)
                continue
            g = score(case, tr.history, tr.result, tr.status)
            prior_wall = sum(read(p)["wall_s"] for p in (PRIVATE / key / "attempts").glob(f"{tid}.{rep}.{arm}.*.json"))
            save(path, dict(**asdict(tr), **g, totals=tr.totals(), split=case["split"], model_key=key,
                            finished_at=time.time(), end_to_end_s=prior_wall + time.time()-start, experiment=meta))
            return "saved"
        return "deferred"
    tally = Counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(one, job) for job in schedule]
        for n, future in enumerate(concurrent.futures.as_completed(futures), 1):
            tally[future.result()] += 1
            if n % 100 == 0 or n == len(futures):
                print(f"{n}/{len(futures)} {dict(tally)}", flush=True)
    if ledger.stop.is_set() or tally["deferred"] or tally["skipped"]:
        raise RuntimeError(ledger.reason or f"Incomplete: {dict(tally)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=("all", "learn", "run", "report"))
    parser.add_argument("--workers", type=int, default=16)
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("workers must be positive")
    cases = tasks()
    plan = checked_plan(cases)
    PRIVATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    PRIVATE.chmod(0o700)
    with (PRIVATE / "study.lock").open("a") as lock, (PRIVATE / "recovery.lock").open("a") as recovery:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        # Finish any separately recovered job before reconciling abandoned calls.
        fcntl.flock(recovery, fcntl.LOCK_EX)
        ledger = Ledger(PRIVATE / "charges.sqlite3")
        if args.phase in ("all", "learn"):
            if RECEIPT.exists():
                frozen_banks(plan)
            else:
                if any((PRIVATE / m / "evaluation").exists() for m in MODELS):
                    raise ValueError("Evaluation exists before bank receipts")
                banks = {m: derive_lessons(m, cases, plan, ledger, args.workers) for m in MODELS}
                save(RECEIPT, bank_receipt(banks, plan))
        if args.phase in ("all", "run"):
            run_all(cases, plan, ledger, args.workers)
        if args.phase in ("all", "report"):
            from scripts.memory_openrouter_results import report
            report(cases, plan, ledger)


if __name__ == "__main__":
    main()
