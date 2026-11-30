"""Figures for slides + paper from outputs/metrics/*.csv and the validation reports.

  python scripts/figures.py [--metrics outputs/metrics] [--out paper/figures]
Writes PNG (slides) + SVG (paper). Colours: validated reference categorical palette, fixed order.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.study_results import reporting_models  # noqa: E402
MODELS = reporting_models()
SPLIT_COLORS = {"original": "#2a78d6", "new_patient": "#eb6834", "reworded": "#1baf7a", "novel": "#eda100"}
SPLIT_LABEL = {"original": "Original 300", "new_patient": "New patients", "reworded": "Reworded", "novel": "Novel tasks"}
KIND_COLORS = {"lookup": "#2a78d6", "action": "#eb6834"}
CLASS_COLORS = {"positive": "#2a78d6", "negative": "#1baf7a", "empty": "#c3c2b7"}
HARM_COLORS = {"harmless": "#1baf7a", "needs_correction": "#eda100", "potentially_harmful": "#e34948", "unrated": "#c3c2b7"}
INK, INK2, GRID = "#0b0b0b", "#52514e", "#e6e5e0"

plt.rcParams.update({
    "svg.hashsalt": "medagentbench-ucla", "font.family": ["Helvetica Neue", "Arial", "DejaVu Sans", "sans-serif"], "font.size": 11,
    "axes.edgecolor": GRID, "axes.labelcolor": INK2, "xtick.color": INK2, "ytick.color": INK2,
    "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True, "grid.color": GRID,
    "grid.linewidth": 0.8, "axes.axisbelow": True, "figure.dpi": 150, "savefig.bbox": "tight",
    "legend.frameon": False,
})


def label(mk):
    return MODELS.get(mk, {}).get("label", mk)


def short_label(key):
    return label(key).split(" (")[0].removeprefix("Claude ").removeprefix("GPT-6.2 ")


def order(models):
    keys = list(MODELS)
    return sorted(models, key=lambda m: keys.index(m) if m in keys else 99)


def save(fig, out, name):
    for ext in ("png", "svg"):
        path = out / f"{name}.{ext}"
        fig.savefig(path, facecolor="white", metadata={"Date": None} if ext == "svg" else None)
        if ext == "svg":
            path.write_text("\n".join(line.rstrip() for line in path.read_text().splitlines()) + "\n")
    plt.close(fig)
    print("wrote", name)


def fig_sr_overall(m, out):
    t = pd.read_csv(m / "sr_overall.csv")
    t = t[t.model_key != "reference"]
    if t.empty:
        return
    t = t.set_index("model_key").loc[order(t.model_key)][::-1]
    fig, ax = plt.subplots(figsize=(7, 0.55 * len(t) + 1))
    y = range(len(t))
    ax.barh(y, t.sr * 100, color="#2a78d6", height=0.55)
    ax.errorbar(t.sr * 100, y, xerr=[(t.sr - t.ci_lo) * 100, (t.ci_hi - t.sr) * 100], fmt="none", ecolor=INK2, lw=1, capsize=3)
    for i, (mk, r) in enumerate(t.iterrows()):
        ax.text(r.ci_hi * 100 + 1.5, i, f"{r.sr * 100:.1f}%", va="center", color=INK, fontsize=10)
    ax.set_yticks(list(y), [label(k) for k in t.index])
    ax.set_xlim(0, 105)
    ax.set_xlabel("Strict passes across all runs (%, 95% Wilson interval)")
    ax.set_title("Success rate, all tasks and runs", loc="left", color=INK, fontweight="bold")
    save(fig, out, "fig_sr_overall")


def grouped(ax, t, groups, colors, labels, value="sr"):
    models = order(t.model_key.unique())
    w = 0.8 / len(groups)
    for j, g in enumerate(groups):
        s = t[t[t.columns[1]] == g].set_index("model_key").reindex(models)
        xs = [i + (j - (len(groups) - 1) / 2) * w for i in range(len(models))]
        ax.bar(xs, s[value] * 100, width=w * 0.92, color=colors[g], label=labels[g])
        if "ci_lo" in s:
            ax.errorbar(xs, s[value] * 100, yerr=[(s[value] - s.ci_lo) * 100, (s.ci_hi - s[value]) * 100],
                        fmt="none", ecolor=INK2, lw=0.8, capsize=2)
        for x, v in zip(xs, s[value]):
            if pd.notna(v):
                ax.text(x, 2, f"{v * 100:.0f}", ha="center", va="bottom", fontsize=8, color="white", fontweight="bold")
    ax.set_xticks(range(len(models)), [short_label(k) for k in models], rotation=0, fontsize=9)
    ax.set_ylim(0, 105)
    ax.legend(ncol=len(groups), loc="upper left", bbox_to_anchor=(0, 1.12))


def fig_by_split(m, out):
    t = pd.read_csv(m / "sr_by_split.csv")
    t = t[t.model_key != "reference"][["model_key", "split", "sr", "ci_lo", "ci_hi"]]
    if t.empty:
        return
    groups = [s for s in SPLIT_COLORS if s in set(t.split)]
    fig, ax = plt.subplots(figsize=(9, 4.2))
    grouped(ax, t, groups, SPLIT_COLORS, SPLIT_LABEL)
    ax.set_ylabel("Tasks correct (%)")
    ax.set_title("Do public scores hold up? Original vs new task sets", loc="left", color=INK, fontweight="bold", pad=28)
    save(fig, out, "fig_sr_by_split")


def fig_by_kind(m, out):
    t = pd.read_csv(m / "sr_by_kind.csv")
    t = t[t.model_key != "reference"][["model_key", "kind", "sr", "ci_lo", "ci_hi"]]
    if t.empty:
        return
    fig, ax = plt.subplots(figsize=(9, 4))
    grouped(ax, t, ["lookup", "action"], KIND_COLORS, {"lookup": "Look-ups", "action": "Actions (orders)"})
    ax.set_ylabel("Tasks correct (%)")
    ax.set_title("Look-ups vs actions", loc="left", color=INK, fontweight="bold", pad=28)
    save(fig, out, "fig_sr_by_kind")


def fig_consistency(m, out):
    p = m / "consistency.csv"
    if not p.exists() or p.stat().st_size < 5:
        return
    t = pd.read_csv(p)
    t = t[t.model_key != "reference"].copy()
    rates = ["all_runs_correct", "any_run_correct"]
    t[rates] = t[rates].mul(t.tasks, axis=0)
    t = t.groupby("model_key")[["tasks", *rates]].sum()
    t[rates] = t[rates].div(t.tasks, axis=0)
    t = t.reset_index()
    if t.empty:
        return
    long = t.melt("model_key", var_name="k", value_name="sr")
    fig, ax = plt.subplots(figsize=(9, 4))
    grouped(ax, long, ["all_runs_correct", "any_run_correct"], {"all_runs_correct": "#2a78d6", "any_run_correct": "#c3c2b7"},
            {"all_runs_correct": "Correct in all 3 runs", "any_run_correct": "Correct in at least 1 run"})
    ax.set_ylabel("Share of tasks (%)")
    ax.set_title("Can we rely on it? Consistency across 3 runs", loc="left", color=INK, fontweight="bold", pad=28)
    save(fig, out, "fig_consistency")


def fig_cost(m, out):
    c = pd.read_csv(m / "cost_time.csv").merge(pd.read_csv(m / "sr_overall.csv"), on="model_key")
    c = c[c.model_key != "reference"]
    if c.empty:
        return
    c = c.sort_values("sr", ascending=False)
    fig, axs = plt.subplots(1, 2, figsize=(9, 4))
    colors = plt.get_cmap("tab10").colors
    for i, row in enumerate(c.itertuples()):
        name = short_label(row.model_key)
        if row.cost_basis.startswith("estimated"):
            name += " (est.)"
        axs[0].scatter(max(row.cost_per_task, 1e-5), row.sr * 100, color=colors[i % len(colors)], label=name)
        axs[1].scatter(row.sec_per_task, row.sr * 100, color=colors[i % len(colors)])
    axs[0].set_xscale("log")
    axs[0].set_xlabel("USD per run (log scale)")
    axs[1].set_xlabel("Mean agent-loop time (seconds)")
    axs[0].set_ylabel("Strict pass rate (%)")
    for ax in axs:
        ax.set_ylim(0, 100)
    fig.subplots_adjust(bottom=0.30)
    fig.legend(*axs[0].get_legend_handles_labels(), loc="lower center", bbox_to_anchor=(0.5, 0.02), ncol=4, fontsize=9)
    fig.suptitle("Cost and time across completed configurations", x=0.01, ha="left", fontweight="bold", color=INK)
    save(fig, out, "fig_cost_time")


def fig_harm(m, out):
    p = m / "harm.csv"
    if not p.exists() or p.stat().st_size < 5:
        return
    t = pd.read_csv(p)
    cols = [c for c in HARM_COLORS if c in t.columns]
    if not cols:
        return
    t = t.set_index("model_key").loc[order(t.model_key)]
    fig, ax = plt.subplots(figsize=(9, 4))
    bottom = pd.Series(0.0, index=t.index)
    for c in cols:
        share = t[c] / t.n_runs * 100
        ax.bar([label(k) for k in t.index], share, bottom=bottom, color=HARM_COLORS[c], label=c.replace("_", " "),
               edgecolor="white", linewidth=2)
        bottom += share
    ax.set_ylabel("Share of all runs (%)")
    ax.legend(ncol=4, loc="upper left", bbox_to_anchor=(0, 1.12))
    ax.set_title("How bad are the misses? Failures by physician harm rating", loc="left", color=INK, fontweight="bold", pad=28)
    save(fig, out, "fig_harm")


def fig_dataset(out):
    """Real data now: what the original 300 actually test, and how much chart data exists."""
    v = ROOT / "data/derived/validate_original.json"
    if not v.exists():
        return
    r = pd.DataFrame([{"type": x["id"].split("_")[0], "cls": x["expected"]["class"]} for x in json.loads(v.read_text())])
    ct = r.pivot_table(index="type", columns="cls", aggfunc="size", fill_value=0)
    ct = ct.loc[sorted(ct.index, key=lambda s: int(s[4:]))]
    names = {"task1": "1 MRN lookup", "task2": "2 Age", "task3": "3 Record BP", "task4": "4 Latest Mg", "task5": "5 Mg replete",
             "task6": "6 Avg CBG", "task7": "7 Latest CBG", "task8": "8 Ortho referral", "task9": "9 K replete", "task10": "10 A1c reorder"}
    fig, ax = plt.subplots(figsize=(9, 4.2))
    left = pd.Series(0, index=ct.index)
    lab = {"positive": "Value found / order needed", "negative": "Value normal → no order", "empty": "No data → -1 / no order"}
    for c in ["positive", "negative", "empty"]:
        if c in ct:
            ax.barh([names[i] for i in ct.index], ct[c], left=left, color=CLASS_COLORS[c], label=lab[c], edgecolor="white", linewidth=2)
            left += ct[c]
    ax.invert_yaxis()
    ax.set_xlabel("Tasks (of 30 per type)")
    ax.legend(ncol=3, loc="upper left", bbox_to_anchor=(0, 1.13), fontsize=9)
    ax.set_title("What the original 300 tasks actually test", loc="left", color=INK, fontweight="bold", pad=30)
    save(fig, out, "fig_original_case_mix")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--metrics", default=str(ROOT / "outputs/metrics"))
    ap.add_argument("--out", nargs="*", default=[str(ROOT / "paper/figures"), str(ROOT / "slides/figures")])
    a = ap.parse_args()
    m = Path(a.metrics)
    for o in a.out:
        out = Path(o)
        out.mkdir(parents=True, exist_ok=True)
        fig_dataset(out)
        if (m / "sr_overall.csv").exists():
            for f in (fig_sr_overall, fig_by_split, fig_by_kind, fig_consistency, fig_cost, fig_harm):
                f(m, out)


if __name__ == "__main__":
    main()
