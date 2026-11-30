"""Robustness checks for the methods and results sections of the paper and deck.

1. Task-level intervals. Runs of one task are not independent, so a 95% interval that treats every run as a separate
   sample is too narrow. This resamples tasks (4,000 bootstrap draws, seed 7) and writes
   outputs/metrics/sr_task_ci.csv next to the run-level Wilson intervals in sr_by_split.csv.
2. Llama 3.3 70B reproduction on the original 300 tasks against the published score (MedAgentBench Table 3).
3. Server paging. The benchmark server returns 20 entries per page unless a query asks for fewer. We count runs whose
   GET results were paged, and compare outcomes inside the same task (only the original 300, graded by the Stanford key).

Writes outputs/metrics/sr_task_ci.csv and outputs/metrics/robustness.json.
  python scripts/robustness.py
"""
from __future__ import annotations

import csv
import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.metrics import load_runs, wilson  # noqa: E402
from scripts.study_results import inputs, load_series, reporting_models  # noqa: E402

OUT = ROOT / "outputs" / "metrics"
N_BOOT, SEED = 4000, 7
COUNT1 = re.compile(r"[?&]_count=1(?:&|$)")
NEXT_LINK = '"relation": "next"'


def task_ci(sub):
    """Pooled success rate over runs, with a bootstrap that resamples tasks (each task keeps its runs)."""
    g = sub.groupby("task_id")["correct"].agg(["sum", "count"])
    c, n = g["sum"].to_numpy(float), g["count"].to_numpy(float)
    k, big_n = c.sum(), n.sum()
    rng = np.random.default_rng(SEED)
    idx = rng.integers(0, len(c), size=(N_BOOT, len(c)))
    boots = np.sort(c[idx].sum(1) / n[idx].sum(1))
    return k, big_n, len(c), k / big_n, float(boots[int(0.025 * N_BOOT)]), float(boots[int(0.975 * N_BOOT) - 1])


def main():
    tasks, _ = inputs()
    models = reporting_models()
    df = load_runs(False)
    df = df[~df.pilot]  # same rule as the headline tables
    rows = []
    for mk, sub in df.groupby("model_key"):
        if mk == "reference":
            continue
        for split in ("original", "new_patient", "reworded", "novel", "all"):
            s = sub if split == "all" else sub[sub["split"] == split]
            if s.empty:
                continue
            k, n, nt, sr, lo, hi = task_ci(s.assign(correct=s["correct"].astype(int)))
            rows.append({"model_key": mk, "split": split, "n_tasks": nt, "n_runs": int(n), "k": int(k),
                         "sr": round(sr, 6), "ci_task_lo": round(lo, 6), "ci_task_hi": round(hi, 6)})
    with (OUT / "sr_task_ci.csv").open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)

    # 2. Reproduction: Llama 3.3 70B on the original 300 against the published score (one attempt per task, n = 300).
    ours = next(r for r in rows if r["model_key"] == "llama-3.3-70b" and r["split"] == "original")
    pub_sr = float(models["llama-3.3-70b"]["published_sr"])
    pub_n = 300
    pub_k = round(pub_sr * pub_n)
    _, p_lo, p_hi = wilson(pub_k, pub_n)
    overlap = not (ours["ci_task_hi"] < p_lo or p_hi < ours["ci_task_lo"])
    reproduction = {
        "model_key": "llama-3.3-70b", "split": "original",
        "ours": {"k": ours["k"], "n": ours["n_runs"], "sr": ours["sr"], "ci_task": [ours["ci_task_lo"], ours["ci_task_hi"]]},
        "published": {"sr": round(pub_sr, 4), "k": pub_k, "n": pub_n, "ci_wilson": [round(p_lo, 4), round(p_hi, 4)],
                      "source": "MedAgentBench (arXiv v2) Table 3; assumes one attempt per task (pass@1)"},
        "overlap": bool(overlap),
    }

    # 3. Paging, from the main run files (latest non-error attempt per task and run), original 300 only.
    paging = {"split": "original", "page_size_observed": None, "models": {}}
    sizes = []
    for mk, original in df[df.split == "original"].groupby("model_key"):
        if original.task_id.nunique() != 300:
            continue
        best = {k: r for k, r in load_series(mk, tasks).items() if r["split"] == "original"}
        if not best:
            continue
        stats = {"runs": len(best), "paged_runs": 0, "correct_paged": 0, "paged_n": 0, "correct_not_paged": 0,
                 "not_paged_n": 0, "failures": 0, "failures_in_paged": 0, "page_follow_requests": 0}
        per_task = defaultdict(lambda: {"paged": [], "not": []})
        for (t, _), r in best.items():
            paged = False
            for st in r["steps"]:
                env, url = st.get("env_response") or "", st.get("url") or ""
                if st.get("action") == "GET":
                    if "_getpages" in url:
                        stats["page_follow_requests"] += 1
                    if NEXT_LINK in env and not COUNT1.search(url):
                        paged = True
                        try:
                            body = json.loads(env.split("response from the GET request:\n", 1)[1].rsplit(". Please call FINISH", 1)[0])
                            sizes.append(len(body.get("entry", [])))
                        except (IndexError, ValueError):
                            pass
            ok = int(bool(r["correct"]))
            stats["failures"] += 1 - ok
            if paged:
                stats["paged_runs"] += 1
                stats["correct_paged"] += ok
                stats["paged_n"] += 1
                stats["failures_in_paged"] += 1 - ok
                per_task[t]["paged"].append(ok)
            else:
                stats["correct_not_paged"] += ok
                stats["not_paged_n"] += 1
                per_task[t]["not"].append(ok)
        both = [t for t, v in per_task.items() if v["paged"] and v["not"]]
        stats["within_task"] = {
            "tasks_with_both": len(both),
            "mean_sr_paged": round(float(np.mean([np.mean(per_task[t]["paged"]) for t in both])), 4) if both else None,
            "mean_sr_not_paged": round(float(np.mean([np.mean(per_task[t]["not"]) for t in both])), 4) if both else None,
        }
        paging["models"][mk] = stats
    if sizes:
        paging["page_size_observed"] = max(set(sizes), key=sizes.count)

    result = {"generated": datetime.now(timezone.utc).isoformat(timespec="seconds"), "bootstrap": {"draws": N_BOOT, "seed": SEED,
              "unit": "task"}, "reproduction": reproduction, "paging": paging}
    (OUT / "robustness.json").write_text(json.dumps(result, indent=1))
    print("wrote", OUT / "sr_task_ci.csv", "and", OUT / "robustness.json")
    print(f"Llama original: {ours['sr']:.4f}, task-level CI {ours['ci_task_lo']:.4f}-{ours['ci_task_hi']:.4f}; published {pub_sr:.4f}, "
          f"Wilson {p_lo:.4f}-{p_hi:.4f}; overlap {overlap}")
    for mk, s in paging["models"].items():
        print(f"{mk}: paged {s['paged_runs']} of {s['runs']} runs; SR paged {s['correct_paged']}/{s['paged_n']}, not paged {s['correct_not_paged']}/{s['not_paged_n']}; "
              f"failures in paged runs {s['failures_in_paged']}/{s['failures']}; follow-up page requests {s['page_follow_requests']}; within-task {s['within_task']}")


if __name__ == "__main__":
    main()
