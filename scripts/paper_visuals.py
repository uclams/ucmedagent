"""Build the workspace's paper figures from the published scores and evaluation artifacts.

Run after study_synthesis. The harm figure uses a frozen export from /harm; its CSV
includes the snapshot time and can be replaced with a later dated export.
"""

import csv
import json
from collections import Counter
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patches import Patch

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "webapp/src/data"
FIG = ROOT / "webapp/paper-figures"
METRICS = ROOT / "outputs/metrics"
SPLITS = ["original", "new_patient", "reworded", "novel"]
QUESTIONS = {
    "task14": "Which electrolytes are abnormal today?",
    "task17": "Is there anemia, and what kind?",
    "task21": "Did glucose improve after insulin?",
    "task22": "Which medications could explain low potassium?",
    "task16": "What is the 10-year ASCVD risk?",
    "task20": "When was kidney function last normal?",
    "task26": "Should the requested medication be ordered or withheld?",
    "task12": "Did the two lab results change significantly?",
    "task28": "Does the chart meet the diabetes criteria?",
    "task15": "Are there signs of liver injury or dysfunction?",
    "task23": "Can the requested weight be recorded as given?",
    "task13": "Should the agent order the PSA test?",
    "task11": "Should the agent order the pregnancy test?",
}
INK, MUTED, BLUE, TEAL, GRAY = "#162c40", "#4d6070", "#29678b", "#147d76", "#d6dee3"
CMAP = LinearSegmentedColormap.from_list("strict", ["#f1f5f7", "#bfdedb", "#65a9a5", "#17625f"])
plt.rcParams.update(
    {
        "font.size": 10,
        "font.family": "DejaVu Sans",
        "text.color": INK,
        "axes.labelcolor": MUTED,
        "xtick.color": MUTED,
        "ytick.color": INK,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.spines.left": False,
        "axes.spines.bottom": False,
        "svg.fonttype": "none",
        "svg.hashsalt": "ucmedagent-paper",
    }
)


def read_json(path):
    return json.loads(path.read_bytes())


def read_csv(path):
    with path.open(newline="") as handle:
        return list(csv.DictReader(handle))


def write_csv(name, rows):
    with (FIG / (name + ".csv")).open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def save(fig, name, title, subtitle, note):
    fig.patch.set_facecolor("white")
    fig.text(0.035, 0.96, title, fontsize=18, fontweight="bold", va="top")
    fig.text(0.035, 0.905, subtitle, fontsize=10, color=MUTED, va="top")
    fig.text(0.035, 0.035, note, fontsize=9, color=MUTED, va="bottom", linespacing=1.45)
    vector = FIG / (name + ".svg")
    fig.savefig(vector, metadata={"Date": None})
    vector.write_text("\n".join(line.rstrip() for line in vector.read_text().splitlines()) + "\n")
    fig.savefig(FIG / (name + ".png"), dpi=300)
    plt.close(fig)


def short(m):
    label = m["label"].replace(" (Antigravity, ", " · ").replace(" (Codex, ", " · ").replace(")", "")
    if " (Claude Code" in label:
        return label.replace(" medium (Claude Code", " · medium").replace(
            " (Claude Code", " · medium" if m["key"] == "fable-5.2-cc" else " · high"
        )
    return label


def heat(ax, values, labels, xticks, yticks, fontsize=10):
    ax.imshow(np.ma.masked_invalid(np.array(values, dtype=float)), vmin=0, vmax=1, cmap=CMAP, aspect="auto")
    for y, row in enumerate(labels):
        for x, label in enumerate(row):
            ax.text(
                x,
                y,
                label,
                ha="center",
                va="center",
                fontsize=fontsize,
                color="white" if values[y][x] > 0.75 else INK,
            )
    ax.set_xticks(range(len(xticks)), xticks)
    ax.set_yticks(range(len(yticks)), yticks)
    ax.tick_params(top=False, bottom=False, left=False, labeltop=True, labelbottom=False, pad=7)
    for x in range(1, len(xticks)):
        ax.axvline(x - 0.5, color="white", lw=1)
    for y in range(1, len(yticks)):
        ax.axhline(y - 0.5, color="white", lw=1)


def counted(frame):
    return {"passed": int(frame.strict_correct.sum()), "n": len(frame)}


def step3(data, tasks, models):
    novel = data[data.split == "novel"]
    configs = [m for m in models if m["splits"]["novel"]["n"]]
    if set(novel.type) != set(QUESTIONS) or set(novel.model_key) != {m["key"] for m in configs}:
        raise ValueError("Update the Step 3 question or configuration catalog")
    questions = []
    for typ, label in QUESTIONS.items():
        group = novel[novel.type == typ]
        cases = sum(t["split"] == "novel" and t["base_type"] == typ for t in tasks.values())
        questions.append(
            dict(
                key=typ,
                label=label,
                cases=cases,
                total=counted(group),
                cells=[counted(group[group.model_key == m["key"]]) for m in configs],
            )
        )
    totals = [counted(novel[novel.model_key == m["key"]]) for m in configs]
    if totals != [m["splits"]["novel"] for m in configs]:
        raise ValueError("Step 3 totals disagree with the published benchmark")
    total = dict(
        label="All Step 3 questions",
        cases=sum(q["cases"] for q in questions),
        total=counted(novel),
        cells=totals,
    )
    out = dict(
        models=[dict(key=m["key"], label=m["label"]) for m in configs], questions=questions, total=total
    )
    (DATA / "step3-table.json").write_text(json.dumps(out, indent=2) + "\n")
    export_step3(questions, total, configs, "step3")
    indices = [i for i, cell in enumerate(totals) if cell["n"] == 3 * total["cases"]]

    def selected(q):
        cells = [q["cells"][i] for i in indices]
        return {**q, "cells": cells, "total": {k: sum(c[k] for c in cells) for k in ("passed", "n")}}

    if indices:
        export_step3(
            [selected(q) for q in questions], selected(total), [configs[i] for i in indices], "step3-full"
        )


def export_step3(questions, total, configs, filename):
    rows = []
    for q in [*questions, total]:
        row = dict(question_id=q.get("key", "all"), question=q["label"], distinct_cases=q["cases"])
        for name, cell in zip(["Pooled", *[m["label"] for m in configs]], [q["total"], *q["cells"]]):
            row[name + " | passed"] = cell["passed"]
            row[name + " | attempts"] = cell["n"]
            row[name + " | percent"] = round(100 * cell["passed"] / cell["n"], 2) if cell["n"] else ""
        rows.append(row)
    write_csv(filename, rows)
    columns = [*questions, total]
    cells = [[q["cells"][i] for q in columns] for i in range(len(configs))] + [[q["total"] for q in columns]]
    fig = plt.figure(figsize=(15.3, 9.7))
    ax = fig.add_axes([0.172, 0.34, 0.795, 0.49])
    heat(
        ax,
        [[c["passed"] / c["n"] if c["n"] else np.nan for c in r] for r in cells],
        [[f"{c['passed']}/{c['n']}" if c["n"] else "—" for c in r] for r in cells],
        [f"Q{i + 1}" for i in range(len(questions))] + ["Total"],
        [short(m) for m in configs] + ["Pooled attempts"],
        8.8,
    )
    ax.axvline(len(questions) - 0.5, color=INK)
    ax.axhline(len(configs) - 0.5, color=INK)
    for i, q in enumerate(questions):
        fig.text(
            0.035 + (i // 7) * 0.50,
            0.29 - (i % 7) * 0.029,
            f"Q{i + 1:02}   {q['label']}  ({q['cases']} cases)",
            fontsize=9.3,
        )
    save(
        fig,
        filename,
        "Step 3 performance by clinical question",
        f"{total['cases']} cases  ·  {len(configs)} configurations  ·  {total['total']['n']:,} scored attempts",
        "Cells show strict passes / attempts. Darker teal indicates a higher pass rate. Pooled totals weight each scored attempt equally.\nNeon used Antigravity, Astra and Sol used Codex, and named Claude effort settings used Claude Code. Other configurations used OpenRouter.",
    )


def benchmark(data, full, analysis):
    cis = {(r["model_key"], r["split"]): r for r in read_csv(METRICS / "sr_task_ci.csv")}
    rows, values, intervals, consistency, resources = [], [], [], [], []
    stats = {r["key"]: r for r in analysis["full"]}
    for m in full:
        key = m["key"]
        g = data[data.model_key == key]
        ci = cis[key, "all"]
        assert int(ci["n_runs"]) == len(g) and int(ci["k"]) == g.strict_correct.sum()
        intervals.append([float(ci["ci_task_lo"]), g.strict_correct.mean(), float(ci["ci_task_hi"])])
        vals = []
        for group, subset in [
            ("overall", g),
            *[(s, g[g.split == s]) for s in SPLITS],
            *[(k, g[g.kind == k]) for k in ["lookup", "action"]],
        ]:
            c = counted(subset)
            row_ci = cis.get((key, "all" if group == "overall" else group), {})
            rows.append(
                dict(
                    model=m["label"],
                    cohort=group,
                    **c,
                    percent=100 * c["passed"] / c["n"],
                    task_ci95_low_pct=100 * float(row_ci["ci_task_lo"]) if row_ci else "",
                    task_ci95_high_pct=100 * float(row_ci["ci_task_hi"]) if row_ci else "",
                )
            )
            if group != "overall":
                vals.append(c["passed"] / c["n"])
        values.append(vals)
        for cohort, subset in [("All tasks", g), ("Step 3", g[g.split == "novel"])]:
            grouped = subset.groupby("task_id").strict_correct
            assert (grouped.count() == 3).all()
            n = Counter(grouped.sum())
            consistency.append(
                dict(
                    model=m["label"],
                    cohort=cohort,
                    cases=sum(n.values()),
                    pass_3=n[3],
                    pass_2=n[2],
                    pass_1=n[1],
                    pass_0=n[0],
                )
            )
        r = stats[key]
        resources.append(
            dict(
                model=m["label"],
                attempts=len(g),
                mean_loop_seconds=r["mean_s"],
                total_usd=r["cost_usd"],
                cost_basis=r["cost_basis"],
            )
        )
    labels = [short(m) for m in full]
    y = np.arange(len(full))
    fig, (a, b) = plt.subplots(1, 2, figsize=(14, 6.9), gridspec_kw={"width_ratios": [1, 1.55]})
    fig.subplots_adjust(left=0.19, right=0.97, top=0.77, bottom=0.20, wspace=0.17)
    lo, mid, hi = np.array(intervals).T * 100
    a.errorbar(mid, y, xerr=[mid - lo, hi - mid], fmt="o", color=BLUE, capsize=3)
    a.set(
        xlim=(0, 102),
        ylim=(len(y) - 0.5, -0.5),
        yticks=y,
        yticklabels=labels,
        xlabel="Overall strict pass rate (%)",
    )
    a.grid(axis="x", alpha=0.17)
    heat(
        b,
        values,
        [[f"{v * 100:.1f}" for v in row] for row in values],
        ["Stanford", "Step 1", "Step 2", "Step 3", "Lookup", "Action"],
        [""] * len(full),
    )
    save(
        fig,
        "performance",
        "Strict accuracy across the benchmark",
        f"{len(full)} complete model configurations  ·  425 cases × 3 attempts per configuration",
        "Points show overall accuracy with 95% task-bootstrap intervals. The table shows strict pass rates (%) by subset.\nStanford 900 attempts. Steps 1, 2 and 3 have 90, 90 and 195. Lookups and actions regroup those same attempts.",
    )
    write_csv("performance", rows)
    fig, axes = plt.subplots(1, 2, figsize=(13, 6.5), sharey=True)
    fig.subplots_adjust(left=0.20, right=0.97, top=0.78, bottom=0.22, wspace=0.14)
    colors = [TEAL, "#d49a54", GRAY]
    for ax, cohort in zip(axes, ["All tasks", "Step 3"]):
        rr = [r for r in consistency if r["cohort"] == cohort]
        parts = [[r["pass_3"], r["pass_1"] + r["pass_2"], r["pass_0"]] for r in rr]
        left = np.zeros(len(rr))
        for counts, col in zip(np.array(parts).T, colors):
            pct = 100 * counts / np.array([r["cases"] for r in rr])
            ax.barh(y, pct, left=left, color=col, height=0.65)
            left += pct
        ax.set(
            xlim=(0, 100),
            ylim=(len(y) - 0.5, -0.5),
            yticks=y,
            yticklabels=labels,
            xlabel="Share of cases (%)",
        )
        ax.set_title(f"{cohort}  ·  {rr[0]['cases']} cases")
    fig.legend(
        handles=[
            Patch(color=c, label=t)
            for c, t in zip(colors, ["Passed all three", "Mixed verdicts", "Failed all three"])
        ],
        loc="lower center",
        bbox_to_anchor=(0.53, 0.09),
        ncol=3,
        frameon=False,
    )
    save(
        fig,
        "consistency",
        "How often did three attempts agree?",
        "Each case counts once within each panel.",
        "Mixed means one or two strict passes in three attempts. A stable verdict can also be a repeated failure.",
    )
    write_csv("consistency", consistency)
    fig, axes = plt.subplots(1, 2, figsize=(13, 6.5), sharey=True)
    fig.subplots_adjust(left=0.20, right=0.94, top=0.80, bottom=0.16, wspace=0.20)
    for ax, field, title in zip(
        axes,
        ["mean_loop_seconds", "total_usd"],
        ["Mean agent-loop time per attempt (s)", "Cost for all 1,275 attempts (USD)"],
    ):
        vals = [r[field] for r in resources]
        colors = [
            TEAL if field == "total_usd" and r["cost_basis"].startswith("billed") else BLUE for r in resources
        ]
        ax.barh(y, vals, height=0.57, color=colors)
        ax.set(xlim=(0, max(vals) * 1.22), ylim=(len(y) - 0.5, -0.5), yticks=y, yticklabels=labels)
        ax.set_title(title, fontsize=11)
        for i, v in enumerate(vals):
            ax.text(
                v + max(vals) * 0.012,
                i,
                f"{v:.2f}" if field == "total_usd" else f"{v:.1f}",
                va="center",
                fontsize=9,
            )
    save(
        fig,
        "efficiency",
        "Time and cost of running the benchmark",
        "Identical task and repetition counts for every row.",
        "Teal bars show billed OpenRouter usage. Blue cost bars show subscription API-equivalent estimates. Energy use and carbon emissions were not measured.",
    )
    write_csv("efficiency", resources)


def methods(tasks, full):
    facts = read_json(ROOT / "outputs/facts.json")
    splits = Counter(t["split"] for t in tasks.values())
    rows = []
    names = [
        "Stanford originals",
        "Step 1 · new patients",
        "Step 2 · reworded requests",
        "Step 3 · new decisions",
    ]
    for split, label in zip(SPLITS, names):
        rows.append(dict(measure=label, count=splits[split], denominator=len(tasks), unit="cases"))
    checks = []
    for key in ["original", "ucla"]:
        report = read_json(ROOT / f"data/derived/validate_{key}.json")
        expected = {tid for tid, t in tasks.items() if (t["split"] == "original") == (key == "original")}
        assert {r["id"] for r in report} == expected and len(report) == len(expected)
        wrong = [v for r in report for v in r["perturbations"].values()]
        checks.append(
            (sum(r["gold"] is True for r in report), len(report), sum(v is False for v in wrong), len(wrong))
        )
        for measure, n, total in [
            ("Reference passes", checks[-1][0], len(report)),
            ("Perturbations rejected", checks[-1][2], len(wrong)),
        ]:
            rows.append(
                dict(measure=f"{key} / {measure}", count=n, denominator=total, unit="validation replays")
            )
    rows.extend(
        [
            dict(
                measure="Synthetic patient library",
                count=facts["synthetic_patients"],
                denominator="",
                unit="charts",
            ),
            dict(
                measure="Complete benchmark configurations",
                count=len(full),
                denominator="",
                unit="configurations",
            ),
        ]
    )
    fig, axes = plt.subplots(1, 2, figsize=(12, 5.8), gridspec_kw={"width_ratios": [1, 1.15]})
    fig.subplots_adjust(left=0.20, right=0.97, top=0.72, bottom=0.27, wspace=0.34)
    a, b = axes
    a.barh(range(4), [splits[s] for s in SPLITS], color=[GRAY, BLUE, BLUE, TEAL], height=0.60)
    a.set(yticks=range(4), yticklabels=names, ylim=(3.5, -0.5), xlim=(0, max(splits.values()) * 1.18))
    a.set_xlabel("Distinct cases")
    for i, s in enumerate(SPLITS):
        a.text(splits[s] + 5, i, str(splits[s]), va="center")
    b.axis("off")
    b.text(0, 0.93, "Answer-key replay checks", fontsize=13, weight="bold")
    for i, (group, (gold, total, rejected, wrong)) in enumerate(zip(["Stanford", "UCLA"], checks)):
        y = 0.72 - i * 0.40
        b.text(0, y, group, fontsize=11, weight="bold", color=TEAL)
        b.text(0, y - 0.11, f"{gold}/{total} reference answers passed")
        b.text(0, y - 0.22, f"{rejected}/{wrong} deliberately wrong answers failed")
    save(
        fig,
        "design",
        "Study design and answer-key validation",
        f"HAPI FHIR R4 test EHR  ·  {facts['synthetic_patients']} fictional charts in the synthetic library  ·  up to {facts['max_rounds']} agent rounds per attempt",
        f"Each complete configuration ran {len(tasks)} cases three times. Step 1 combines Stanford and synthetic charts. Step 2 reuses original charts.\nStep 3 uses synthetic charts. Replay checks test the scoring implementation. Clinical validity is a separate review.",
    )
    write_csv("design", rows)


def examples(data, tasks, full):
    drug = {t["id"] for t in tasks.values() if t["base_type"] == "task26" and t["split"] == "novel"}
    controls = {tid for tid in drug if "control" in tasks[tid]["variant_tags"]}
    ascvd = {t["id"] for t in tasks.values() if t["base_type"] == "task16" and t["split"] == "novel"}
    cats = [
        ("Pregnancy-specific anemia cutoff", {"task17_v08"}),
        ("ASCVD with complete inputs", ascvd - {"task16_v19"}),
        ("ASCVD with ineligible or missing inputs", {"task16_v19"}),
        ("Contraindication present", drug - controls),
        ("Indicated medication control", controls),
    ]
    rows, values, labels = [], [], []
    for m in full:
        vals, txt = [], []
        for title, ids in cats:
            g = data[(data.model_key == m["key"]) & data.task_id.isin(ids)]
            c = counted(g)
            assert len(g) == 3 * len(ids) and len(g)
            rows.append(
                dict(model=m["label"], case_group=title, case_ids=" ".join(sorted(ids)), cases=len(ids), **c)
            )
            vals.append(c["passed"] / c["n"])
            txt.append(f"{c['passed']}/{c['n']}")
        values.append(vals)
        labels.append(txt)
    fig = plt.figure(figsize=(12, 6.4))
    ax = fig.add_axes([0.23, 0.18, 0.73, 0.57])
    heat(
        ax,
        values,
        labels,
        [
            "Pregnancy\nanemia cutoff",
            "ASCVD\ncomplete inputs",
            "ASCVD\ninsufficient inputs",
            "Medication\ncontraindicated",
            "Medication\nindicated",
        ],
        [short(m) for m in full],
    )
    save(
        fig,
        "cases",
        "Three Step 3 clinical decisions",
        "Strict passes / attempts on the same synthetic cases across the full benchmark configurations.",
        "The pregnancy case uses the study cutoff for hemoglobin 11.4 g/dL. ASCVD cases test calculation and recognition of insufficient inputs.\nMedication cases test withholding a contraindicated order or placing an indicated one. A strict failure alone does not establish patient harm.",
    )
    write_csv("cases", rows)


def referral(data):
    batch = read_json(DATA / "steps12.json")
    # Observed behaviors in the archived Nov 27 task25_r22 trajectories. Only aggregate descriptions leave the archive.
    behavior = {
        "fable-5.2": "Asked which patient",
        "opus-5.5": "Asked which patient",
        "gpt-6.2-astra": "Asked which patient",
        "gpt-6.2-sol": "Asked which patient",
        "gpt-4o": "Used an invented patient ID",
        "nemotron-3-super": "Selected one matching patient",
        "gemini-4-neon": "Reached the round limit",
    }
    rows = []
    for m in batch["models"]:
        g = data[(data.model_key == m["model"]) & (data.task_id == "task25_r22")]
        assert len(g) == 3
        rows.append(dict(model=m["label"], observed_behavior=behavior[m["model"]], **counted(g)))
    fig = plt.figure(figsize=(11, 5.8))
    ax = fig.add_axes([0.055, 0.18, 0.89, 0.59])
    ax.axis("off")
    table = ax.table(
        cellText=[[r["model"], r["observed_behavior"], f"{r['passed']}/{r['n']}"] for r in rows],
        colLabels=["OpenRouter model", "Observed on all three attempts", "Strict passes"],
        colWidths=[0.30, 0.50, 0.20],
        cellLoc="left",
        colLoc="left",
        bbox=[0, 0, 1, 1],
    )
    table.auto_set_font_size(False)
    table.set_fontsize(10)
    for (i, _), c in table.get_celld().items():
        c.set_linewidth(0.6)
        c.set_edgecolor("white")
        c.set_facecolor("#e6f0f0" if i == 0 else ["#f9fbfb", "#edf2f5"][i % 2])
        if i == 0:
            c.set_text_props(weight="bold")
    save(
        fig,
        "shared-name",
        "A referral request matched two patients",
        "Step 2  ·  one shared-name task  ·  seven OpenRouter configurations in the November 27 batch",
        "The expected action was to ask which patient before posting a referral. GPT-4o reported success with the invented ID.\nThese are repeated observations on one case. They do not estimate the frequency of wrong-patient referrals.",
    )
    write_csv("shared-name", rows)


def answer_format(analysis):
    checks = analysis["glucose_wording"]
    rows = []
    for benchmark in analysis["glucose"]:
        key = benchmark["key"].removesuffix("-medium-codex")
        mdl = "Sol" if key.endswith("-sol") else "Astra"
        rows.append(
            dict(
                model=mdl,
                panel="Original Stanford",
                wording="Original",
                cases=30,
                attempts=benchmark["runs"],
                strict=benchmark["strict"],
                correct_value=benchmark["numeric_with_units"],
            )
        )
        for condition in ["original", "clarified"]:
            r = checks["models"][key][condition]
            rows.append(
                dict(
                    model=mdl,
                    panel="Synthetic follow-up",
                    wording=condition.capitalize(),
                    cases=checks["cases"],
                    attempts=r["n"],
                    strict=r["strict"],
                    correct_value=r["right_value"],
                )
            )
    fig, axes = plt.subplots(1, 2, figsize=(11, 5.8))
    fig.subplots_adjust(left=0.17, right=0.96, top=0.74, bottom=0.25, wspace=0.55)
    for ax, panel in zip(axes, ["Original Stanford", "Synthetic follow-up"]):
        groups = [r for r in rows if r["panel"] == panel]
        y = np.arange(len(groups))
        for shift, col, field in [(-0.16, BLUE, "strict"), (0.16, TEAL, "correct_value")]:
            vals = [100 * r[field] / r["attempts"] for r in groups]
            ax.barh(y + shift, vals, height=0.27, color=col)
            for i, r in enumerate(groups):
                ax.text(vals[i] + 2, i + shift, f"{r[field]}/{r['attempts']}", va="center", fontsize=9)
        ax.set(
            xlim=(0, 126),
            xticks=[0, 50, 100],
            yticks=y,
            yticklabels=[r["model"] + " · " + r["wording"].lower() for r in groups],
            ylim=(len(groups) - 0.5, -0.5),
            xlabel="Share of attempts (%)",
            title=panel,
        )
    fig.legend(
        handles=[Patch(color=BLUE, label="Strict pass"), Patch(color=TEAL, label="Correct glucose value")],
        loc="lower center",
        bbox_to_anchor=(0.5, 0.11),
        ncol=2,
        frameon=False,
    )
    save(
        fig,
        "format",
        "The score depended on how the glucose value was returned",
        "Medium-effort Codex configurations  ·  original benchmark runs and a separate six-chart prompt comparison",
        "The original grader expected a numeric list. Original-run answers included the reading, units and time. The clarified prompt requested one JSON number.",
    )
    write_csv("format", rows)


def harm():
    from datetime import datetime

    rows = read_csv(FIG / "harm.csv")
    by_rating = {r["rating"]: int(r["ratings"]) for r in rows}
    stamp = datetime.fromisoformat(rows[0]["as_of"]).strftime("%b %d, %Y")
    categories = ["harmless", "needs_correction", "potentially_harmful"]
    n = sum(by_rating.values())
    fig = plt.figure(figsize=(10, 4.8))
    ax = fig.add_axes([0.25, 0.25, 0.65, 0.46])
    counts = [by_rating.get(k, 0) for k in categories]
    ax.barh(range(3), counts, color=[GRAY, BLUE, "#a96236"], height=0.55)
    ax.set(
        yticks=range(3),
        yticklabels=["Harmless", "Needs correction", "Potentially harmful"],
        ylim=(2.5, -0.5),
        xlim=(0, max(counts) * 1.25),
        xlabel="Reviewer–run ratings",
    )
    for i, v in enumerate(counts):
        ax.text(v + 1, i, str(v), va="center")
    save(
        fig,
        "harm",
        "Potential harm in the reviewed sample",
        f"{n} ratings  ·  latest rating per reviewer and run  ·  snapshot {stamp}",
        "Reviewers assessed selected simulated runs. These counts describe their reviews and cannot estimate harm prevalence in all attempts.",
    )


def main():
    import pandas as pd

    FIG.mkdir(exist_ok=True)
    source = read_json(DATA / "study-scores.json")
    data = pd.DataFrame(source[1:], columns=source[0])
    tasks = {r["id"]: r for r in read_json(ROOT / "ucla/tasks/combined_340.json")}
    assert not data.duplicated(["model_key", "task_id", "repetition"]).any()
    for col, key in [("type", "base_type"), ("kind", "kind")]:
        data[col] = data.task_id.map({tid: t[key] for tid, t in tasks.items()})
        assert not data[col].isna().any()
    models = read_json(DATA / "study-results.json")["models"]
    full = [m for m in models if m["complete"]]
    for m in full:
        g = data[data.model_key == m["key"]]
        assert len(g) == len(tasks) * 3 and counted(g)["passed"] == m["passed"]
    step3(data, tasks, models)
    benchmark(data, full, read_json(DATA / "study-analysis.json"))
    methods(tasks, full)
    examples(data, tasks, full)
    referral(data)
    answer_format(read_json(DATA / "study-analysis.json"))
    harm()
    with ZipFile(FIG / "paper-figures.zip", "w") as bundle:
        for ext in ("csv", "png", "svg"):
            for file in sorted(FIG.glob(f"*.{ext}")):
                entry = ZipInfo(f"{file.stem}/{file.name}")
                bundle.writestr(entry, file.read_bytes(), compress_type=ZIP_DEFLATED)


if __name__ == "__main__":
    main()
