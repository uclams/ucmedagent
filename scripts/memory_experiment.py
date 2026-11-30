"""Train and freeze a v2-style lesson bank per model, then run paired UCLA evaluations."""
import argparse
import concurrent.futures
import fcntl
import hashlib
import json
import os
import random
import re
import tempfile
import time
from collections import Counter, defaultdict
from contextlib import contextmanager
from pathlib import Path

from scripts.astra_codex import BASE_INSTRUCTIONS, Client, EFFORT, ROOT, score_case
from ucla.agent_loop import build_prompt

STUDY = "ucla-memory-v1"
SEED = 20261129
MODELS = ("gpt-6.2-sol", "gpt-6.2-astra")
ARMS = ("baseline", "memory")
REPS = (1, 2, 3)
DATASET = ROOT / "ucla/tasks/combined_340.json"
PLAN = ROOT / "ucla/experiments" / (STUDY + ".json")
PRIVATE = ROOT / "outputs/raw" / STUDY
TRAINER = (
    "Write one short reusable instruction from a failed clinical benchmark training example. "
    "Use only the supplied instruction, recorded attempt and reference response as evidence. "
    "Focus on the main transferable mistake. Defer case-dependent criteria to the current task and chart. "
    "Never copy a patient name, identifier, measurement, number, date, URL, order identifier or a worked answer. "
    "Do not invent clinical guidelines, diagnoses, doses or actions. Return only JSON with a single string "
    'named "lesson", in one to three sentences of at most 450 characters total.'
)


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(dir=path.parent, prefix="." + path.name + "-")
    try:
        with os.fdopen(fd, "w") as out:
            json.dump(value, out, indent=2, ensure_ascii=False)
            out.write("\n")
        os.replace(name, path)
    finally:
        Path(name).unlink(missing_ok=True)


def read(path):
    return json.loads(path.read_bytes())


def tasks():
    return {t["id"]: t for t in read(DATASET) if t["split"] in ("new_patient", "reworded", "novel")}


def make_plan(cases):
    """Balance target-patient groups by step and task type without looking at outcomes."""
    groups = defaultdict(Counter)
    for t in cases.values():
        groups[t["eval_MRN"]][t["split"], t["base_type"]] += 1
    patients = sorted(groups)
    totals = sum(groups.values(), Counter())
    targets = {k: max(1, min(n - 1, round(n / 3))) for k, n in totals.items()}
    n_train = round(len(patients) / 3)

    def loss(counts):
        missing = sum(counts[k] in (0, n) for k, n in totals.items())
        distance = sum((counts[k] - targets[k]) ** 2 / totals[k] for k in totals)
        return missing, round(distance, 10)

    rng = random.Random(SEED)
    candidates = [set(rng.sample(patients, n_train)) for _ in range(128)]
    training = min(candidates, key=lambda c: loss(sum((groups[p] for p in sorted(c)), Counter())))
    counts = sum((groups[p] for p in sorted(training)), Counter())
    while True:
        best, swap = loss(counts), None
        for take in sorted(training):
            for give in sorted(set(patients) - training):
                trial = counts - groups[take] + groups[give]
                candidate = loss(trial)
                if candidate < best:
                    best, swap = candidate, (take, give, trial)
        if swap is None:
            break
        take, give, counts = swap
        training.remove(take)
        training.add(give)
    if loss(counts)[0]:
        raise ValueError("Patient grouping did not preserve training and test cases in every stratum")
    parts = {"training": [], "held_out": []}
    for tid, c in sorted(cases.items()):
        parts["training" if c["eval_MRN"] in training else "held_out"].append(tid)
    return dict(study=STUDY, seed=SEED, dataset_sha256=hashlib.sha256(DATASET.read_bytes()).hexdigest(),
                models=list(MODELS), effort=EFFORT, repetitions=list(REPS), max_failed_tasks_per_type=5,
                training_patients=n_train, held_out_patients=len(patients)-n_train, **parts)


def checked_plan(cases):
    p = read(PLAN)
    train, test = set(p["training"]), set(p["held_out"])
    if (p["study"] != STUDY or p["models"] != list(MODELS) or p["effort"] != EFFORT
            or p["repetitions"] != list(REPS) or p["dataset_sha256"] != hashlib.sha256(DATASET.read_bytes()).hexdigest()
            or train & test or train | test != set(cases)
            or len(train) != len(p["training"]) or len(test) != len(p["held_out"])):
        raise ValueError("Frozen study manifest differs from the experiment")
    a, b = ({cases[t]["eval_MRN"] for t in ids} for ids in (train, test))
    if a & b or (len(a), len(b)) != (p["training_patients"], p["held_out_patients"]):
        raise ValueError("Target patients overlap or cohort size changed")
    return p


def failure_examples(model, cases, plan):
    series = ROOT / "outputs/raw" / (model.rsplit("-", 1)[1] + "-medium") / "runs"
    def archived(tid, rep):
        rec = read(series / f"{tid}.{rep}.json")
        if (rec["model"], rec["model_params"]["effort"]) != (model, EFFORT):
            raise ValueError(f"Unexpected model configuration for {model}/{tid}/{rep}")
        return rec
    return select_failure_examples(cases, plan, archived)


def select_failure_examples(cases, plan, archived):
    """Select and reference-check training evidence identically across model backends."""
    examples, by_type = {}, Counter()
    for tid in sorted(plan["training"], key=lambda t: digest([SEED, t])):
        case = cases[tid]
        kind = case["base_type"]
        if by_type[kind] >= plan["max_failed_tasks_per_type"]:
            continue
        for rep in REPS:
            rec = archived(tid, rep)
            if ((rec["task_id"], rec["run"]) != (tid, rep)
                    or rec["history"][0]["content"] != build_prompt(case) or not isinstance(rec["correct"], bool)):
                raise ValueError(f"Archived training run differs for {tid}/{rep}")
            if rec["correct"] or rec["status"] in ("task_error", "model_error") or "grader exception:" in rec["grader_log"].lower():
                continue
            actions = [s["model_output"] for s in rec["steps"]]
            examples[tid] = dict(rep=rep, task=case["instruction"], context=case["context"], actions=actions,
                                 final=rec["result"], status=rec["status"])
            by_type[kind] += 1
            break
    with (ROOT / "outputs/runs/reference.jsonl").open() as fh:
        for line in fh:
            rec = json.loads(line)
            tid = rec["task_id"]
            if tid in examples:
                if not rec["correct"] or "expected" in examples[tid]:
                    raise ValueError("Unverified or duplicate training reference")
                examples[tid]["expected"] = {k: rec["expected"][k] for k in ("finish", "posts")}
    if not examples or any("expected" not in ex for ex in examples.values()):
        raise ValueError("Missing failed training examples or reference responses")
    return examples


def lesson_ok(value):
    prohibited = r"(?:https?://|@|[<>]|\b(?:task\d+|S\d{7})\b|(?<![A-Za-z])\b\d+(?:\.\d+)?\b)"
    return isinstance(value, str) and 12 <= len(value.strip()) <= 450 and not re.search(prohibited, value, re.I)


@contextmanager
def session(model, instructions):
    with tempfile.TemporaryDirectory(prefix="mab-memory-") as cwd:
        c = Client(cwd, model=model, base_instructions=instructions)
        try:
            yield c
        finally:
            c.close()


def generate_lesson(model, tid, example, plan_hash):
    path = PRIVATE / model / "lessons" / (tid + ".json")
    provenance = dict(task=tid, repetition=example["rep"], model=model, plan_hash=plan_hash,
                      evidence_hash=digest(example), trainer_hash=digest(TRAINER))
    if path.exists():
        prev = read(path)
        if any(prev.get(k) != v for k, v in provenance.items()):
            raise ValueError("Training example or lesson instructions changed after selection")
        return prev
    packet = re.sub(r"\bS\d{7}\b", "[patient]", json.dumps(example, ensure_ascii=False))
    prior = []
    for attempt in range(2):
        prompt = packet
        if attempt:
            prompt += "\nReturn only the required JSON. Remove all identifiers and numeric literals."
        with session(model, TRAINER) as client:
            client.start()
            response, _ = client.chat([dict(role="user", content=prompt)])
            prior.extend(client.usage)
        try:
            proposal = json.loads(response.strip()).get("lesson")
        except (ValueError, AttributeError):
            proposal = None
        if lesson_ok(proposal):
            break
    result = dict(**provenance, lesson=proposal.strip() if lesson_ok(proposal) else None, usage=prior)
    save(path, result)
    return result


def freeze_banks(cases, plan, workers):
    banks = {}
    for model in MODELS:
        path = PRIVATE / model / "bank.json"
        examples = failure_examples(model, cases, plan)
        ph = digest(plan)
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
            futures = [pool.submit(generate_lesson, model, tid, ex, ph) for tid, ex in sorted(examples.items())]
            entries = [f.result() for f in futures]
        lessons = list(dict.fromkeys(e["lesson"] for e in entries if e["lesson"]))
        if not lessons:
            raise ValueError("No usable lessons")
        bank = dict(model=model, plan_hash=ph, trainer_hash=digest(TRAINER), sources=[
            {k: e[k] for k in ("task", "repetition", "evidence_hash", "lesson")} for e in entries],
                    lessons=lessons)
        if path.exists() and read(path) != bank:
            raise ValueError("An existing frozen memory bank differs")
        if not path.exists():
            save(path, bank)
        banks[model] = bank
        print(f"{model}: {len(lessons)} lessons from {len(entries)} failed training cases; SHA-256 {digest(bank)}", flush=True)
    verify_receipt(plan, banks, create=True)


def verify_receipt(plan, banks, *, create=False):
    path = PLAN.with_name(STUDY + "-banks.json")
    receipt = dict(study=STUDY, plan_hash=digest(plan), banks={
        model: dict(sha256=digest(bank), lessons=len(bank["lessons"]),
                    examples=[[s["task"], s["repetition"]] for s in bank["sources"]])
        for model, bank in banks.items()
    })
    if create and not path.exists():
        save(path, receipt)
    if read(path) != receipt:
        raise ValueError("Frozen banks differ from the pre-evaluation receipt")


def bank_for(model, plan):
    bank = read(PRIVATE / model / "bank.json")
    if (bank["model"] != model or bank["plan_hash"] != digest(plan) or bank["trainer_hash"] != digest(TRAINER)
            or any(source["task"] not in plan["training"] for source in bank["sources"])
            or not bank["lessons"] or not all(lesson_ok(x) for x in bank["lessons"])):
        raise ValueError("Memory bank provenance differs")
    return bank


def system_prompt(arm, bank):
    if arm == "baseline":
        return BASE_INSTRUCTIONS
    if arm != "memory":
        raise ValueError(arm)
    return BASE_INSTRUCTIONS + "\n\n<memory>\n" + "\n".join("- " + x for x in bank["lessons"]) + "\n</memory>"


def jobs(plan):
    pairs = [(m, tid, rep) for m in MODELS for tid in plan["held_out"] for rep in REPS]
    rng = random.Random(SEED)
    rng.shuffle(pairs)
    work = []
    for m, tid, rep in pairs:
        arms = list(ARMS)
        rng.shuffle(arms)
        work.extend((m, tid, rep, a) for a in arms)
    return work


def run_file(model, tid, rep, arm):
    return PRIVATE / model / "evaluation" / arm / f"{tid}.{rep}.json"


def run_all(cases, plan, workers):
    banks = {m: bank_for(m, plan) for m in MODELS}
    verify_receipt(plan, banks)
    fingerprint = digest(plan)
    bank_hashes = {m: digest(b) for m, b in banks.items()}
    # Persist both banks together before the first held-out response is collected.
    lockfile = PRIVATE / "frozen.json"
    frozen = dict(plan_hash=fingerprint, bank_hashes=bank_hashes)
    if lockfile.exists() and read(lockfile) != frozen:
        raise ValueError("Plan or banks changed after evaluation was frozen")
    if not lockfile.exists():
        save(lockfile, frozen)
    prompts = {(m, a): system_prompt(a, b) for m, b in banks.items() for a in ARMS}

    def one(job):
        model, tid, rep, arm = job
        target = run_file(*job)
        meta = dict(study=STUDY, plan_hash=fingerprint, bank_hash=bank_hashes[model],
                    arm=arm, prompt_hash=digest(prompts[model, arm]))
        if target.exists():
            rec = read(target)
            if (rec.get("experiment") != meta or (rec["task_id"], rec["run"], rec["model"]) != (tid, rep, model)
                    or not isinstance(rec["correct"], bool)):
                raise ValueError("Stored evaluation conflicts with this experiment")
            return
        start = time.time()
        with session(model, prompts[model, arm]) as client:
            try:
                rec = score_case(cases[tid], rep, client, start, keep_grader_exceptions=True)
            except Exception as exc:
                dest = PRIVATE / model / "attempts" / f"{tid}.{rep}.{arm}.{time.time_ns()}.json"
                save(dest, dict(**meta, task_id=tid, run=rep, error=str(exc), usage=client.usage))
                raise
        save(target, dict(**rec, experiment=meta))

    schedule = jobs(plan)
    # The two arms of every pair run adjacent in a seeded order. Stop dispatch on a quota or service failure.
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        pending = {}
        it = iter(schedule)
        def dispatch():
            try:
                job = next(it)
            except StopIteration:
                return
            pending[pool.submit(one, job)] = job
        for _ in range(workers):
            dispatch()
        done = 0
        while pending:
            finished, _ = concurrent.futures.wait(pending, return_when=concurrent.futures.FIRST_COMPLETED)
            for future in finished:
                job = pending.pop(future)
                try:
                    future.result()
                except Exception as exc:
                    raise RuntimeError(f"Deferred {job}, resume with the same command: {exc}") from exc
                done += 1
                if done % 25 == 0 or done == len(schedule):
                    print(f"{done}/{len(schedule)} evaluations verified or saved", flush=True)
                dispatch()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("plan", "learn", "run"))
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("workers must be positive")
    os.umask(0o077)
    cases = tasks()
    PRIVATE.mkdir(parents=True, exist_ok=True)
    with (PRIVATE / "study.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if args.action == "plan":
            manifest = make_plan(cases)
            if PLAN.exists() and read(PLAN) != manifest:
                raise ValueError("Refusing to replace a different frozen study plan")
            if not PLAN.exists():
                save(PLAN, manifest)
        plan = checked_plan(cases)
        print(f"Training {len(plan['training'])} tasks / {plan['training_patients']} patients; "
              f"held out {len(plan['held_out'])} tasks / {plan['held_out_patients']} patients", flush=True)
        if args.action == "learn":
            freeze_banks(cases, plan, args.workers)
        elif args.action == "run":
            run_all(cases, plan, args.workers)


if __name__ == "__main__":
    main()
