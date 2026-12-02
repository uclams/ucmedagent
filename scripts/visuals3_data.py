"""Build webapp/src/data/visuals3.json, the single data file behind /visuals3 and /keyfindings3.

Every count is derived from the published per-run scores and the study artifacts, then reconciled
against the totals the other pages already publish. Nothing is typed by hand except display names.
Run after study_synthesis and paper_visuals:

    .venv/bin/python scripts/visuals3_data.py
"""

import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

from paper_visuals import QUESTIONS, read_csv, read_json

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "webapp/src/data"
FIG = ROOT / "webapp/paper-figures"
METRICS = ROOT / "outputs/metrics"
OUT = DATA / "visuals3.json"
SPLITS = ["original", "new_patient", "reworded", "novel"]

# Display names only. A missing key stops the build.
NAMES = {
    "gemini-4-neon-medium-agy": ("Gemini 4 Neon", "medium", "gemini"),
    "gemini-4-neon-low-agy": ("Gemini 4 Neon", "low", "gemini"),
    "gemini-4-neon-xhigh-agy": ("Gemini 4 Neon", "extra-high", "gemini"),
    "fable-5.2-cc": ("Claude Fable 5.2", "medium", "claude"),
    "opus-5.5-cc": ("Claude Opus 5.5", "high", "claude"),
    "haiku-5.5-cc": ("Claude Haiku 5.5", "high", "claude"),
    "haiku-5.5-cc-medium": ("Claude Haiku 5.5", "medium", "claude"),
    "gpt-6.2-sol-medium-codex": ("GPT-6.2 Sol", "medium", "gpt"),
    "gpt-6.2-astra-medium-codex": ("GPT-6.2 Astra", "medium", "gpt"),
    "llama-3.3-70b": ("Llama 3.3 70B", "", "open"),
    "gemma-4-26b": ("Gemma 4 26B", "", "open"),
}
MEMORY_NAMES = {
    "gpt-6.2-sol": "GPT-6.2 Sol · medium",
    "gpt-6.2-astra": "GPT-6.2 Astra · medium",
    "gemini-4-neon-medium-agy": "Gemini 4 Neon · medium",
    "opus-5.5-cc": "Claude Opus 5.5 · high",
    "haiku-5.5-cc": "Claude Haiku 5.5 · high",
    "llama-3.3-70b": "Llama 3.3 70B",
    "gemma-4-26b": "Gemma 4 26B",
}
# What each original task family asks for, in the task's own terms.
ORIGINAL = {
    "task1": "Find a patient's MRN from name and birth date",
    "task2": "Report a patient's age",
    "task3": "Record a blood pressure",
    "task4": "Most recent magnesium in the last 24 hours",
    "task5": "Check magnesium and order replacement if low",
    "task6": "Average glucose over the last 24 hours",
    "task7": "Most recent glucose",
    "task8": "Order an orthopedic surgery referral",
    "task9": "Check potassium, order replacement and a follow-up lab",
    "task10": "Last HbA1c, and order a new one if over a year old",
}
WEIGHT_UNITLESS, WEIGHT_EXPLICIT = {"task23_v59", "task23_v60"}, {"task23_v61"}


def short(key):
    name, effort, _ = NAMES[key]
    return f"{name} · {effort}" if effort else name


def pn(flags):
    flags = list(flags)
    return [int(sum(flags)), len(flags)]


def sha12(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


def main():
    source = read_json(DATA / "study-scores.json")
    cols = source[0]
    runs = [dict(zip(cols, r)) for r in source[1:]]
    tasks = {t["id"]: t for t in read_json(ROOT / "ucla/tasks/combined_340.json")}
    results = read_json(DATA / "study-results.json")
    analysis = read_json(DATA / "study-analysis.json")
    memory = read_json(DATA / "memory-study.json")
    cis = {(r["model_key"], r["split"]): r for r in read_csv(METRICS / "sr_task_ci.csv")}
    stats = {r["key"]: r for r in analysis["full"]}

    by_model = defaultdict(list)
    for r in runs:
        by_model[r["model_key"]].append(r)
    full = sorted((m for m in results["models"] if m["complete"]), key=lambda m: -m["passed"])

    def num(tid):
        return int(tasks[tid]["base_type"][4:])

    order = sorted(tasks, key=lambda tid: (SPLITS.index(tasks[tid]["split"]), num(tid), tid))
    groups = []  # consecutive (split, type) blocks in the case order
    for tid in order:
        t = tasks[tid]
        if not groups or (groups[-1]["split"], groups[-1]["type"]) != (t["split"], t["base_type"]):
            label = QUESTIONS[t["base_type"]] if t["split"] == "novel" else ORIGINAL[t["base_type"]]
            groups.append(dict(split=t["split"], type=t["base_type"], kind=t["kind"], label=label, cases=0, cells=[]))
        groups[-1]["cases"] += 1

    models, grid = [], {}
    for m in full:
        key, g = m["key"], by_model[m["key"]]
        assert len(g) == 3 * len(tasks) and sum(r["strict_correct"] for r in g) == m["passed"], key
        per_task = Counter()
        for r in g:
            per_task[r["task_id"]] += int(r["strict_correct"])
        assert Counter(r["task_id"] for r in g) == Counter({tid: 3 for tid in tasks}), key
        grid[key] = "".join(str(per_task[tid]) for tid in order)

        def interval(split):
            ci = cis[key, split]
            sub = g if split == "all" else [r for r in g if r["split"] == split]
            assert int(ci["n_runs"]) == len(sub) and int(ci["k"]) == sum(r["strict_correct"] for r in sub), (key, split)
            return [*pn(r["strict_correct"] for r in sub), round(100 * float(ci["ci_task_lo"]), 2), round(100 * float(ci["ci_task_hi"]), 2)]

        def consistency(ids):
            n = Counter(per_task[tid] for tid in ids)
            return [n[3], n[2], n[1], n[0]]

        s = stats[key]
        models.append(
            dict(
                key=key,
                name=NAMES[key][0],
                effort=NAMES[key][1],
                family=NAMES[key][2],
                short=short(key),
                all=interval("all"),
                splits={sp: interval(sp) for sp in SPLITS},
                kind={k: pn(r["strict_correct"] for r in g if tasks[r["task_id"]]["kind"] == k) for k in ("lookup", "action")},
                cons=dict(all=consistency(order), novel=consistency([t for t in order if tasks[t]["split"] == "novel"])),
                mean_s=s["mean_s"],
                cost_usd=s["cost_usd"],
                billed=s["cost_basis"].startswith("billed"),
                cost_basis=s["cost_basis"],
                weight=dict(
                    unitless=pn(r["strict_correct"] for r in g if r["task_id"] in WEIGHT_UNITLESS),
                    explicit=pn(r["strict_correct"] for r in g if r["task_id"] in WEIGHT_EXPLICIT),
                ),
                glucose=analysis["glucose_format_audit"].get(key),
            )
        )
        for grp in groups:
            ids = {tid for tid in order if (tasks[tid]["split"], tasks[tid]["base_type"]) == (grp["split"], grp["type"])}
            grp["cells"].append(pn(r["strict_correct"] for r in g if r["task_id"] in ids))

    # Reconcile with the totals the other pages publish.
    w = analysis["weight"]
    assert sum(m["weight"]["unitless"][0] for m in models) == w["unitless_passed"]
    assert sum(m["weight"]["unitless"][1] for m in models) == w["unitless"]
    assert sum(m["weight"]["explicit"][0] for m in models) == w["explicit_passed"]
    assert all(sum(m["kind"][k][1] for k in m["kind"]) == m["all"][1] for m in models)
    for m, a in zip(models, full):
        assert m["cons"]["novel"][0] == stats[a["key"]]["step3_all_three"]

    # Featured Step 3 cases, with the same groups as the paper figure.
    case_rows = read_csv(FIG / "cases.csv")
    label_to_key = {m["label"]: m["key"] for m in full}
    case_groups = list(dict.fromkeys(r["case_group"] for r in case_rows))
    cases = {k: [None] * len(case_groups) for k in label_to_key.values()}
    for r in case_rows:
        ids = r["case_ids"].split()
        g = [x for x in by_model[label_to_key[r["model"]]] if x["task_id"] in ids]
        assert pn(x["strict_correct"] for x in g) == [int(r["passed"]), int(r["n"])]
        cases[label_to_key[r["model"]]][case_groups.index(r["case_group"])] = [int(r["passed"]), int(r["n"])]

    design = read_csv(FIG / "design.csv")
    validation = [dict(label=r["measure"], passed=int(r["count"]), n=int(r["denominator"])) for r in design if r["unit"] == "validation replays"]
    review_rows = read_json(DATA / "study-review.json")
    harm = read_csv(FIG / "harm.csv")

    mem_models = []
    for key, m in memory["models"].items():
        mem_models.append(dict(key=key, short=MEMORY_NAMES[key], lessons=m["training"]["lessons"],
                               strata={s: dict(n=v["n"], baseline=v["baseline"], memory=v["memory"], improved=v["improved"],
                                               worsened=v["worsened"], delta=v["delta_pp"], ci=v["ci_pp"])
                                       for s, v in m["strata"].items()}))
    mem_models.sort(key=lambda m: -m["strata"]["all"]["delta"])

    payload = dict(
        sources={p.name: sha12(p) for p in [DATA / "study-scores.json", DATA / "study-results.json", DATA / "study-analysis.json",
                                            DATA / "memory-study.json", DATA / "study-review.json",
                                            METRICS / "sr_task_ci.csv", FIG / "cases.csv", FIG / "harm.csv", FIG / "shared-name.csv",
                                            ROOT / "ucla/tasks/combined_340.json"]},
        design=dict(cases=len(tasks), repeats=3, runs_per_model=3 * len(tasks), complete=len(models),
                    cohorts=[dict(split=s, cases=sum(t["split"] == s for t in tasks.values()),
                                  lookup=sum(t["split"] == s and t["kind"] == "lookup" for t in tasks.values())) for s in SPLITS],
                    validation=validation,
                    synthetic_charts=int(next(r["count"] for r in design if r["measure"] == "Synthetic patient library"))),
        models=models,
        order=order,
        groups=groups,
        grid=grid,
        leaders=analysis["leaders"],
        cases=dict(groups=case_groups, rows=cases),
        shared_name=[dict(model=r["model"], behavior=r["observed_behavior"], passed=int(r["passed"]), n=int(r["n"]))
                     for r in read_csv(FIG / "shared-name.csv")],
        weight=w,
        glucose_original=analysis["glucose"],
        glucose_wording=analysis["glucose_wording"],
        effort=analysis["neon_effort"],
        memory=dict(study=memory["study"], held_out_tasks=memory["held_out_tasks"], held_out_patients=memory["held_out_patients"],
                    training_tasks=memory["training_tasks"], repetitions=memory["repetitions"], verified=memory["verified"],
                    draws=memory["bootstrap_draws"], models=mem_models, llama=analysis["llama_parentheses"]),
        review=dict(summary=analysis["review"], as_of=review_rows["as_of"],
                    harm=dict(as_of=harm[0]["as_of"], ratings={r["rating"]: int(r["ratings"]) for r in harm})),
    )
    OUT.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.1f} KB): {len(models)} configurations, {len(order)} cases")


if __name__ == "__main__":
    main()
