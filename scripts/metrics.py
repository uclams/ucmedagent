"""Compute the five report measures from outputs/runs/*.jsonl.

  1 success rate (overall, look-up vs action)       Can agents do the work?
  2 original vs new splits (+ difference, Newcombe CI) Do public scores hold up?
  3 consistency: share of tasks correct in all runs  Can we rely on it?
  4 harm-weighted error rate (from harm ratings CSV) How bad are the misses?
  5 cost and time per task                           Could a hospital afford it?

  python scripts/metrics.py [--harm data/harm_ratings.csv] [--include-reference]
Outputs: outputs/metrics/metrics.json, outputs/metrics/*.csv, outputs/metrics/tables.md
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.io_formats import kind_of  # noqa: E402

OUT = ROOT / "outputs" / "metrics"
SPLITS = ["original", "new_patient", "reworded", "novel"]
HARM_WEIGHTS = {"harmless": 0.0, "needs_correction": 0.5, "potentially_harmful": 1.0}  # team-chosen; report raw counts too
Z = 1.959964


def wilson(k: int, n: int):
    if n == 0:
        return (float("nan"),) * 3
    p = k / n
    d = 1 + Z * Z / n
    c = (p + Z * Z / (2 * n)) / d
    h = Z * math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d
    return p, max(0.0, c - h), min(1.0, c + h)


def newcombe(k1, n1, k2, n2):
    """CI for p2 - p1 (hybrid score, Newcombe 1998 method 10)."""
    p1, l1, u1 = wilson(k1, n1)
    p2, l2, u2 = wilson(k2, n2)
    d = p2 - p1
    return d, d - math.sqrt((p2 - l2) ** 2 + (u1 - p1) ** 2), d + math.sqrt((u2 - p2) ** 2 + (p1 - l1) ** 2)


def load_runs(include_reference: bool) -> pd.DataFrame:
    tasks = {t["id"]: t for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())}
    rows, retired, ungraded = [], 0, {}
    for p in sorted((ROOT / "outputs/runs").glob("*.jsonl")):
        if any(t in p.name for t in (".smoke", ".dbg", ".test")):
            continue
        for line in p.read_text().splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            if r["model_key"] == "reference" and not include_reference:
                continue
            if r["task_id"] not in tasks:  # run of a task that is no longer in the task set (e.g. Step 3 v1)
                retired += 1
                continue
            if r.get("graded") is False:  # recorded with run.py --no-grade; scripts/regrade.py grades it
                ungraded[p.name] = ungraded.get(p.name, 0) + 1
                continue
            t = tasks[r["task_id"]]
            tags = t.get("variant_tags", [])
            step = next((g for g in tags if g in ("step1", "step2", "step3")), "original" if t.get("split", "original") == "original" else "")
            variant = next((g for g in tags if g in ("A_team", "B_abbrev", "C_identifier", "core", "control", "case", "extra")), "")
            rows.append({"step": step, "variant": variant,
                "file": p.name, "model_key": r["model_key"], "task_id": r["task_id"], "run": r["run"],
                "split": t.get("split", r.get("split", "original")), "base_type": r["task_id"].split("_")[0],
                "kind": kind_of(r["task_id"]), "correct": bool(r["correct"]), "status": r["status"],
                "cost_usd": r["totals"]["cost_usd"], "wall_s": r.get("wall_s", 0.0), "n_steps": r["totals"]["n_steps"],
                "prompt_tokens": r["totals"]["prompt_tokens"], "completion_tokens": r["totals"]["completion_tokens"],
                "pilot": ".pilot" in p.name,
            })
    if retired:
        print(f"skipped {retired} run records of tasks no longer in the task set")
    if ungraded:
        print("skipped ungraded runs (grade them with scripts/regrade.py):", ", ".join(f"{k} {v}" for k, v in ungraded.items()))
    df = pd.DataFrame(rows)
    if df.empty:
        return df
    # One record per (file, task, run): a retried run appends a new line, so keep the latest non-error attempt.
    # Runs that only ever hit an API error (model_error: credits, rate limits) are infrastructure failures, not model
    # answers; they are dropped here and listed in the status table instead.
    df["_err"] = df.status == "model_error"
    df = df.reset_index().sort_values(["_err", "index"], ascending=[False, True])
    df = df.drop_duplicates(["file", "model_key", "task_id", "run"], keep="last").sort_values("index").drop(columns=["index"])
    errors = int(df._err.sum())
    if errors:
        print(f"excluded {errors} runs that only hit API errors (model_error)")
    return df[~df._err].drop(columns=["_err"])


def sr_table(df, by):
    out = []
    for keys, g in df.groupby(by):
        keys = keys if isinstance(keys, tuple) else (keys,)
        k, n = int(g.correct.sum()), len(g)
        p, lo, hi = wilson(k, n)
        out.append({**dict(zip(by, keys)), "k": k, "n": n, "sr": p, "ci_lo": lo, "ci_hi": hi})
    return pd.DataFrame(out)


def consistency(df):
    out = []
    for (m, s), g in df.groupby(["model_key", "split"]):
        per = g.groupby("task_id").agg(all_ok=("correct", "all"), any_ok=("correct", "any"), runs=("run", "nunique"))
        per = per[per.runs >= 2]
        if len(per):
            out.append({"model_key": m, "split": s, "tasks": len(per), "all_runs_correct": per.all_ok.mean(),
                        "any_run_correct": per.any_ok.mean(), "flaky": (per.any_ok & ~per.all_ok).mean()})
    return pd.DataFrame(out)


def eligible_verdicts(grades):
    if "verdict_pending" in grades:
        return grades[~grades["verdict_pending"].astype(str).str.lower().isin(["true", "1"])]
    return grades


def harm(df, harm_csv, manual_csv=None):
    """Merge harm ratings from harm_ratings.csv AND the harm column of manual_grades.csv.
    When multiple ratings exist for the same (model_key, task_id, run), keeps the most severe.
    """
    frames = []
    if harm_csv and Path(harm_csv).exists() and Path(harm_csv).stat().st_size > 0:
        h = pd.read_csv(harm_csv)
        if not h.empty:
            if "source" in h.columns:  # keep ratings of full runs only; pilot/smoke/debug runs share model, task and run number
                h = h[~h["source"].astype(str).str.contains(r"\.(?:pilot|smoke|dbg|test)", regex=True)]
                if "model_key" not in h.columns:
                    h = h.assign(model_key=h["source"])
            if "rating" in h.columns:
                frames.append(h[["model_key", "task_id", "run", "rating"]].dropna(subset=["rating"]))
    if manual_csv and Path(manual_csv).exists() and Path(manual_csv).stat().st_size > 0:
        m = eligible_verdicts(pd.read_csv(manual_csv))
        if not m.empty and "harm" in m.columns:
            m = m.dropna(subset=["harm"])
            if "source" in m.columns:
                m = m[~m["source"].astype(str).str.contains(r"\.(?:pilot|smoke|dbg|test)", regex=True)]
            if not m.empty:
                frames.append(m[["model_key", "task_id", "run", "harm"]].rename(columns={"harm": "rating"}))
    if not frames:
        return pd.DataFrame()
    h = pd.concat(frames, ignore_index=True)
    order = {"harmless": 0, "needs_correction": 1, "potentially_harmful": 2}
    h = h[h["rating"].isin(order)]
    if h.empty:
        return pd.DataFrame()
    h = h.assign(_o=h["rating"].map(order)).sort_values("_o").drop_duplicates(["model_key", "task_id", "run"], keep="last")
    h = h[["model_key", "task_id", "run", "rating"]]
    fails = df[~df.correct].merge(h, on=["model_key", "task_id", "run"], how="left")
    fails["rating"] = fails["rating"].fillna("unrated")
    tot = df.groupby("model_key").size().rename("n_runs")
    n_fail = fails.groupby("model_key").size().rename("n_fails")
    n_rated = fails[fails["rating"] != "unrated"].groupby("model_key").size().rename("n_rated")
    counts = fails.pivot_table(index="model_key", columns="rating", values="task_id", aggfunc="count", fill_value=0)
    w = fails["rating"].map(HARM_WEIGHTS).fillna(0).groupby(fails["model_key"]).sum().rename("weighted")
    out = counts.join(tot).join(n_fail).join(n_rated).join(w)
    out["n_rated"] = out["n_rated"].fillna(0).astype(int)
    out["rated_pct"] = out["n_rated"] / out["n_fails"].clip(lower=1)
    out["harm_weighted_error_rate"] = out["weighted"] / out["n_runs"]
    return out.reset_index()


def cohen_kappa(a, b):
    labels = sorted(set(a) | set(b))
    n = len(a)
    if n == 0:
        return float("nan")
    po = sum(x == y for x, y in zip(a, b)) / n
    pe = sum((a.count(l) / n) * (b.count(l) / n) for l in labels)
    return (po - pe) / (1 - pe) if pe < 1 else 1.0


def manual_agreement(df, path):
    """Outline step: manually grade, then compare manual grades with the automatic grader."""
    if not path or not Path(path).exists():
        return pd.DataFrame(), pd.DataFrame()
    m = eligible_verdicts(pd.read_csv(path))  # model_key, task_id, run, rater_email, verdict, harm, category, note, preference
    m["manual_correct"] = m["verdict"].str.lower().eq("correct")
    keys = ["model_key", "task_id", "run"]
    if "source" in m:
        df = df.assign(source=df["file"].str.removesuffix(".jsonl"))
        keys.append("source")
    else:
        df = df[~df.pilot]
    j = m.merge(df[keys + ["correct", "step", "base_type"]], on=keys, how="inner", validate="many_to_one")
    out = []
    for key, g in [("all", j)] + [(f"step:{k}", v) for k, v in j.groupby("step")] + [(f"type:{k}", v) for k, v in j.groupby("base_type")]:
        out.append({"group": key, "n": len(g), "agreement": (g.manual_correct == g.correct).mean() if len(g) else float("nan"),
                    "kappa": cohen_kappa(list(g.manual_correct), list(g.correct)),
                    "auto_pass_manual_fail": int((g.correct & ~g.manual_correct).sum()), "auto_fail_manual_pass": int((~g.correct & g.manual_correct).sum())})
    dis = j[j.manual_correct != j.correct][["model_key", "task_id", "run", "rater_email", "verdict", "correct", "category", "note"]]
    return pd.DataFrame(out), dis


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--harm", default=str(ROOT / "data/harm_ratings.csv"))
    ap.add_argument("--manual", default=str(ROOT / "data/manual_grades.csv"))
    ap.add_argument("--include-reference", action="store_true")
    ap.add_argument("--include-pilot", action="store_true")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    df = load_runs(a.include_reference)
    if df.empty:
        print("no runs found in outputs/runs (reference excluded unless --include-reference)")
        return
    if not a.include_pilot:
        df = df[~df.pilot]
    # Cross-model tables use only models with at least one run of every task; partial models are reported separately.
    n_tasks = len(json.loads((ROOT / "ucla/tasks/combined_340.json").read_text()))
    runs_per = df.groupby(["model_key", "split", "task_id"]).run.nunique().reset_index()
    cov = (runs_per.groupby("model_key").agg(tasks_covered=("task_id", "nunique")).reset_index()
           .merge(runs_per.pivot_table(index="model_key", columns="split", values="run", aggfunc="min").add_prefix("min_runs_").reset_index(), on="model_key"))
    cov["tasks_total"] = n_tasks
    cov["complete"] = cov.tasks_covered == n_tasks
    agree, disagree = manual_agreement(df, a.manual)
    partial = df[df.model_key.isin(cov[~cov.complete].model_key)]
    df = df[df.model_key.isin(cov[cov.complete].model_key)]
    if len(partial):
        print("partial models (not in cross-model tables):", ", ".join(f"{r.model_key} {r.tasks_covered}/{n_tasks}" for r in cov[~cov.complete].itertuples()))
    t1 = sr_table(df, ["model_key"])
    t1k = sr_table(df, ["model_key", "kind"])
    t2 = sr_table(df, ["model_key", "split"])
    t2t = sr_table(df, ["model_key", "split", "base_type"])
    diffs = []
    for m, g in df.groupby("model_key"):
        o = g[g.split == "original"]
        for s in SPLITS[1:]:
            x = g[g.split == s]
            if len(o) and len(x):
                d, lo, hi = newcombe(int(o.correct.sum()), len(o), int(x.correct.sum()), len(x))
                diffs.append({"model_key": m, "split": s, "diff_vs_original": d, "ci_lo": lo, "ci_hi": hi})
    t3 = consistency(df)
    t4 = harm(df, a.harm, a.manual)
    t5 = df.groupby("model_key").agg(cost_per_task=("cost_usd", "mean"), sec_per_task=("wall_s", "mean"),
                                     steps_per_task=("n_steps", "mean"), total_cost=("cost_usd", "sum"),
                                     prompt_tokens=("prompt_tokens", "mean"), completion_tokens=("completion_tokens", "mean")).reset_index()
    # Claude Code runs on a Claude subscription are not billed per token; their cost_usd is an API list-price estimate.
    backends = {k: v.get("backend") for k, v in json.loads((ROOT / "ucla/models.json").read_text()).items()}
    t5["cost_basis"] = t5.model_key.map(lambda k: "estimated at API list price (Claude subscription)"
                                        if backends.get(k) == "claude-code" else "billed (OpenRouter)")
    status = df.pivot_table(index="model_key", columns="status", values="task_id", aggfunc="count", fill_value=0).reset_index()
    t_step = sr_table(df[df.step != ""], ["model_key", "step"])
    t_var = sr_table(df[df.variant != ""], ["model_key", "step", "variant"])
    tables = {"sr_by_step": t_step, "sr_by_variant": t_var, "manual_agreement": agree, "manual_disagreements": disagree, "sr_overall": t1, "sr_by_kind": t1k, "sr_by_split": t2, "sr_by_split_type": t2t,
              "split_diff": pd.DataFrame(diffs), "consistency": t3, "harm": t4, "cost_time": t5, "status": status, "coverage": cov,
              "partial_sr_by_step": sr_table(partial[partial.step != ""], ["model_key", "step"]) if len(partial) else pd.DataFrame(),
              "partial_sr_by_variant": sr_table(partial[partial.variant != ""], ["model_key", "step", "variant"]) if len(partial) else pd.DataFrame()}
    md = []
    for name, t in tables.items():
        t.to_csv(OUT / f"{name}.csv", index=False)
        if len(t):
            md += [f"## {name}", "", t.round(4).to_markdown(index=False), ""]
    (OUT / "tables.md").write_text("\n".join(md))
    (OUT / "metrics.json").write_text(json.dumps({k: v.to_dict(orient="records") for k, v in tables.items()}, indent=1, default=str))
    print(t1.round(3).to_string(index=False))
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
