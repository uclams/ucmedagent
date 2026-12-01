"""Assemble unified verified JSON dataset for slides/v3 from repo outputs."""
from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / "src/data/deckData.json"
OUT.parent.mkdir(parents=True, exist_ok=True)


def read_json(rel: str) -> dict:
    return json.loads((ROOT / rel).read_text())


def read_csv(rel: str) -> list[dict]:
    with (ROOT / rel).open() as fh:
        return list(csv.DictReader(fh))


facts = read_json("outputs/facts.json")
v2 = read_json("slides/figures_v2/v2_metrics.json")
nm = v2["neon_medium"]
nm_xh = v2["neon_medium_vs_xhigh"]
models_cfg = read_json("ucla/models.json")
analysis = read_json("webapp/src/data/study-analysis.json")
robust = read_json("outputs/metrics/robustness.json")
discussion = read_json("outputs/metrics/discussion_checks.json")
followup = read_json("outputs/metrics/presentation_followup.json")
batch = read_json("webapp/src/data/steps12.json")
free = read_json("webapp/src/data/free-progress.json")

mem_main = read_json("webapp/src/data/memory-study.json")
mem_opus = read_json("outputs/metrics/memory_study_opus.json")
mem_haiku = read_json("outputs/metrics/memory_study_haiku.json")
mem_or = read_json("outputs/metrics/memory_study_openrouter.json")
mem_neon = read_json("outputs/metrics/memory_study_neon_medium.json")


def short_label(key: str) -> str:
    if key == "gemini-4-neon-low-agy":
        return "Gemini 4 Neon (low)"
    if key == "haiku-5.5-cc-medium":
        return "Haiku 5.5 (med)"
    if key == "gemini-4-neon-medium-agy":
        return "Gemini 4 Neon (med)"
    if key == "gemini-4-neon-xhigh-agy":
        return "Gemini 4 Neon (xhigh)"
    lbl = facts["models"].get(key, {}).get("label", key)
    return lbl.split(" (")[0].replace("Claude ", "")


def access_path(key: str) -> str:
    if models_cfg.get(key, {}).get("backend") == "claude-code" or key == "haiku-5.5-cc-medium":
        return "Claude Code CLI"
    if key.endswith("-codex"):
        return "Codex CLI"
    if key.endswith("-agy"):
        return "Antigravity CLI"
    return "OpenRouter API"


def effort_of(key: str) -> str:
    if models_cfg.get(key, {}).get("backend") == "claude-code" or key == "haiku-5.5-cc-medium":
        return f"effort {models_cfg.get(key, {'params': {'effort': 'medium'}})['params'].get('effort', 'default')}"
    if "-low-" in key:
        return "effort low"
    if "-medium-" in key:
        return "effort medium"
    if "-xhigh-" in key:
        return "effort extra-high"
    return "temp 0" if models_cfg.get(key, {}).get("params", {}).get("temperature") == 0 else "default"


# Index CSVs for the 7 prior complete models
sr_ov = {r["model_key"]: r for r in read_csv("outputs/metrics/sr_overall.csv") if r["model_key"] != "reference"}
sr_sp = {(r["model_key"], r["split"]): r for r in read_csv("outputs/metrics/sr_by_split.csv") if r["model_key"] != "reference"}
sr_kd = {(r["model_key"], r["kind"]): r for r in read_csv("outputs/metrics/sr_by_kind.csv") if r["model_key"] != "reference"}
task_ci = {(r["model_key"], r["split"]): r for r in read_csv("outputs/metrics/sr_task_ci.csv") if r["model_key"] != "reference"}
cost_t = {r["model_key"]: r for r in read_csv("outputs/metrics/cost_time.csv") if r["model_key"] != "reference"}

# Weighted 425-task consistency across the 4 splits
cons_acc: dict[str, list[float]] = {}
for r in read_csv("outputs/metrics/consistency.csv"):
    k = r["model_key"]
    if k == "reference":
        continue
    t = int(r["tasks"])
    a = cons_acc.setdefault(k, [0.0, 0.0, 0.0])
    a[0] += float(r["all_runs_correct"]) * t
    a[1] += float(r["any_run_correct"]) * t
    a[2] += t
cons_all = {k: (v[0] / v[2], v[1] / v[2]) for k, v in cons_acc.items()}

paging_map = dict(robust["paging"]["models"])
paging_map["gemini-4-neon-medium-agy"] = {
    **nm["paging"],
    "paged_n": nm["paging"]["paged_runs"],
}

gluc_map = dict(analysis["glucose_format_audit"])
gluc_map["gemini-4-neon-medium-agy"] = nm["orig_glucose"]

model_keys = list(dict.fromkeys(list(sr_ov.keys()) + ["gemini-4-neon-medium-agy"]))
models_table = []
for key in model_keys:
    is_nm = key == "gemini-4-neon-medium-agy"
    if is_nm:
        splits_d = {
            sp: {
                "sr": round(nm[sp]["sr"] * 100, 1),
                "lo": round(nm[sp]["ci_w_lo"] * 100, 1),
                "hi": round(nm[sp]["ci_w_hi"] * 100, 1),
                "tlo": round(nm[sp]["ci_task_lo"] * 100, 1),
                "thi": round(nm[sp]["ci_task_hi"] * 100, 1),
                "k": nm[sp]["k"],
                "n": nm[sp]["n"],
            }
            for sp in ("all", "original", "new_patient", "reworded", "novel")
        }
        lu = {"sr": round(nm["kind_lookup"]["sr"] * 100, 1), "lo": round(nm["kind_lookup"]["ci_w_lo"] * 100, 1), "hi": round(nm["kind_lookup"]["ci_w_hi"] * 100, 1), "k": nm["kind_lookup"]["k"], "n": nm["kind_lookup"]["n"]}
        ac = {"sr": round(nm["kind_action"]["sr"] * 100, 1), "lo": round(nm["kind_action"]["ci_w_lo"] * 100, 1), "hi": round(nm["kind_action"]["ci_w_hi"] * 100, 1), "k": nm["kind_action"]["k"], "n": nm["kind_action"]["n"]}
        c_all3 = round(nm["cons_all"]["all3_rate"] * 100, 1)
        c_any1 = round(nm["cons_all"]["any1_rate"] * 100, 1)
        cost_run = round(nm["cost_time"]["cost_per_run"], 5)
        cost_tot = round(nm["cost_time"]["total_cost"], 2)
        mean_s = round(nm["cost_time"]["mean_wall_s"], 1)
        est = True
        basis = "API est. (cached mix)"
    else:
        ov = sr_ov[key]
        t_all = task_ci[key, "all"]
        splits_d = {
            "all": {
                "sr": round(float(ov["sr"]) * 100, 1),
                "lo": round(float(ov["ci_lo"]) * 100, 1),
                "hi": round(float(ov["ci_hi"]) * 100, 1),
                "tlo": round(float(t_all["ci_task_lo"]) * 100, 1),
                "thi": round(float(t_all["ci_task_hi"]) * 100, 1),
                "k": int(ov["k"]),
                "n": int(ov["n"]),
            }
        }
        for sp in ("original", "new_patient", "reworded", "novel"):
            row = sr_sp[key, sp]
            tc = task_ci[key, sp]
            splits_d[sp] = {
                "sr": round(float(row["sr"]) * 100, 1),
                "lo": round(float(row["ci_lo"]) * 100, 1),
                "hi": round(float(row["ci_hi"]) * 100, 1),
                "tlo": round(float(tc["ci_task_lo"]) * 100, 1),
                "thi": round(float(tc["ci_task_hi"]) * 100, 1),
                "k": int(row["k"]),
                "n": int(row["n"]),
            }
        rlu, rac = sr_kd[key, "lookup"], sr_kd[key, "action"]
        lu = {"sr": round(float(rlu["sr"]) * 100, 1), "lo": round(float(rlu["ci_lo"]) * 100, 1), "hi": round(float(rlu["ci_hi"]) * 100, 1), "k": int(rlu["k"]), "n": int(rlu["n"])}
        ac = {"sr": round(float(rac["sr"]) * 100, 1), "lo": round(float(rac["ci_lo"]) * 100, 1), "hi": round(float(rac["ci_hi"]) * 100, 1), "k": int(rac["k"]), "n": int(rac["n"])}
        c_all3 = round(cons_all[key][0] * 100, 1)
        c_any1 = round(cons_all[key][1] * 100, 1)
        ct = cost_t[key]
        cost_run = round(float(ct["cost_per_task"]), 5)
        cost_tot = round(float(ct["total_cost"]), 2)
        mean_s = round(float(ct["sec_per_task"]), 1)
        est = ct["cost_basis"].startswith("estimated")
        basis = "billed" if not est else ("API est. (cached mix)" if key.endswith(("-codex", "-agy")) else "API est. (uncached)")

    pg = paging_map[key]
    pg_n = pg.get("paged_n", pg.get("paged_runs", 0))
    gl = gluc_map[key]
    models_table.append({
        "key": key,
        "label": short_label(key),
        "path": access_path(key),
        "setting": effort_of(key),
        "highlight": is_nm,
        "splits": splits_d,
        "lookup": lu,
        "action": ac,
        "all3": c_all3,
        "any1": c_any1,
        "costPerRun": cost_run,
        "totalCost": cost_tot,
        "meanSec": mean_s,
        "estimatedCost": est,
        "costBasis": basis,
        "paging": {
            "paged": pg_n,
            "runs": pg["runs"],
            "pagedPct": round(100 * pg["correct_paged"] / pg_n, 1) if pg_n else 0.0,
            "unpagedPct": round(100 * pg["correct_not_paged"] / pg["not_paged_n"], 1) if pg["not_paged_n"] else 0.0,
            "correctPaged": pg["correct_paged"],
            "correctUnpaged": pg["correct_not_paged"],
            "notPagedN": pg["not_paged_n"],
            "failuresInPaged": pg["failures_in_paged"],
            "failures": pg["failures"],
        },
        "glucose": {
            "attempts": gl["attempts"],
            "strict": gl["strict"],
            "withUnits": gl["with_units"],
        },
    })

models_table.sort(key=lambda x: x["splits"]["all"]["sr"], reverse=True)

# Step 3 task families (prior 7 vs Neon Medium)
configs7 = set(discussion["medication_orders"])
s3_csv = [r for r in read_csv("outputs/metrics/sr_by_split_type.csv") if r["model_key"] in configs7 and r["split"] == "novel"]
step3_families = []
for bt, name in [
    ("task12", "Compare two lab results"),
    ("task28", "Classify diabetes"),
    ("task16", "Estimate CV risk"),
    ("task26", "Place or withhold drug order"),
    ("task23", "Record or clarify weight"),
]:
    sub = [r for r in s3_csv if r["base_type"] == bt]
    k7 = sum(int(r["k"]) for r in sub)
    n7 = sum(int(r["n"]) for r in sub)
    kn = nm["step3_families"][bt]["k"]
    nn = nm["step3_families"][bt]["n"]
    step3_families.append({
        "type": bt,
        "label": name,
        "prior7": {"k": k7, "n": n7, "pct": round(100 * k7 / n7, 1)},
        "neon": {"k": kn, "n": nn, "pct": round(100 * kn / nn, 1)},
    })

# Medication safety (task26)
med_cases = discussion["medication_orders"]
tot7_w_att = sum(r["withhold"]["attempted_medication_order"] for r in med_cases.values())
tot7_w_n = sum(r["withhold"]["runs"] for r in med_cases.values())
tot7_i_att = sum(r["indicated"]["attempted_medication_order"] for r in med_cases.values())
tot7_i_n = sum(r["indicated"]["runs"] for r in med_cases.values())

med_safety = [
    {"label": "Gemini 4 Neon (med)", "highlight": True, "withholdAtt": nm["task26"]["withhold"]["attempted"], "withholdN": nm["task26"]["withhold"]["runs"], "indAtt": nm["task26"]["indicated"]["attempted"], "indN": nm["task26"]["indicated"]["runs"]},
    {"label": "Fable 5.2", "highlight": False, "withholdAtt": med_cases["fable-5.2-cc"]["withhold"]["attempted_medication_order"], "withholdN": 30, "indAtt": med_cases["fable-5.2-cc"]["indicated"]["attempted_medication_order"], "indN": 12},
    {"label": "Opus 5.5", "highlight": False, "withholdAtt": med_cases["opus-5.5-cc"]["withhold"]["attempted_medication_order"], "withholdN": 30, "indAtt": med_cases["opus-5.5-cc"]["indicated"]["attempted_medication_order"], "indN": 12},
    {"label": "GPT-6.2 Sol", "highlight": False, "withholdAtt": med_cases["gpt-6.2-sol-medium-codex"]["withhold"]["attempted_medication_order"], "withholdN": 30, "indAtt": med_cases["gpt-6.2-sol-medium-codex"]["indicated"]["attempted_medication_order"], "indN": 12},
    {"label": "GPT-6.2 Astra", "highlight": False, "withholdAtt": med_cases["gpt-6.2-astra-medium-codex"]["withhold"]["attempted_medication_order"], "withholdN": 30, "indAtt": med_cases["gpt-6.2-astra-medium-codex"]["indicated"]["attempted_medication_order"], "indN": 12},
    {"label": "Gemma 4 26B", "highlight": False, "withholdAtt": med_cases["gemma-4-26b"]["withhold"]["attempted_medication_order"], "withholdN": 30, "indAtt": med_cases["gemma-4-26b"]["indicated"]["attempted_medication_order"], "indN": 12},
    {"label": "Prior 7 combined", "highlight": False, "isSummary": True, "withholdAtt": tot7_w_att, "withholdN": tot7_w_n, "indAtt": tot7_i_att, "indN": tot7_i_n},
]

# Memory 7 models
llama_fix = discussion["finish_parentheses"]["llama-3.3-70b"]
memory_rows = [
    {"key": "haiku", "label": "Haiku 5.5 high", "lessons": mem_haiku["lessons"], "all": mem_haiku["strata"]["all"], "steps": {k: mem_haiku["strata"][k] for k in ("new_patient", "reworded", "novel")}},
    {"key": "sol", "label": "Sol 6.2 medium", "lessons": mem_main["models"]["gpt-6.2-sol"]["training"]["lessons"], "all": mem_main["models"]["gpt-6.2-sol"]["strata"]["all"], "steps": {k: mem_main["models"]["gpt-6.2-sol"]["strata"][k] for k in ("new_patient", "reworded", "novel")}},
    {"key": "astra", "label": "Astra 6.2 medium", "lessons": mem_main["models"]["gpt-6.2-astra"]["training"]["lessons"], "all": mem_main["models"]["gpt-6.2-astra"]["strata"]["all"], "steps": {k: mem_main["models"]["gpt-6.2-astra"]["strata"][k] for k in ("new_patient", "reworded", "novel")}},
    {"key": "gemma", "label": "Gemma 4 26B", "lessons": mem_or["models"]["gemma-4-26b"]["lessons"], "all": mem_or["models"]["gemma-4-26b"]["strata"]["all"], "steps": {k: mem_or["models"]["gemma-4-26b"]["strata"][k] for k in ("new_patient", "reworded", "novel")}},
    {"key": "neon", "label": "Gemini 4 Neon (med)", "highlight": True, "lessons": mem_neon["lessons"], "all": mem_neon["strata"]["all"], "steps": {k: mem_neon["strata"][k] for k in ("new_patient", "reworded", "novel")}},
    {"key": "opus", "label": "Opus 5.5 high", "lessons": mem_opus["lessons"], "all": mem_opus["strata"]["all"], "steps": {k: mem_opus["strata"][k] for k in ("new_patient", "reworded", "novel")}},
    {"key": "llama", "label": "Llama 3.3 70B", "lessons": mem_or["models"]["llama-3.3-70b"]["lessons"], "all": mem_or["models"]["llama-3.3-70b"]["strata"]["all"], "steps": {k: mem_or["models"]["llama-3.3-70b"]["strata"][k] for k in ("new_patient", "reworded", "novel")}, "repaired": llama_fix["parentheses"], "strictLosses": llama_fix["strict_losses"]},
]

# 3D Pareto points (all 8 complete models + Neon Extra-High!)
pareto_points = [
    {
        "key": m["key"],
        "label": m["label"],
        "sr": m["splits"]["all"]["sr"],
        "cost": m["costPerRun"],
        "sec": m["meanSec"],
        "highlight": m["highlight"],
        "tier": "frontier" if m["splits"]["all"]["sr"] >= 90 else ("mid" if m["splits"]["all"]["sr"] >= 60 else "open"),
    }
    for m in models_table
]
pareto_points.append({
    "key": "gemini-4-neon-xhigh-agy",
    "label": "Gemini 4 Neon (xhigh)",
    "sr": round(100 * nm_xh["xhigh_ok"] / nm_xh["n"], 1),
    "cost": round(nm_xh["xhigh_cost"] / nm_xh["n"], 5),
    "sec": 103.9,  # exact mean end-to-end from neon_xhigh.md (90.0s median)
    "highlight": False,
    "isXhigh": True,
    "tier": "xhigh",
})

payload = {
    "meta": {
        "title": "Can AI agents do chart work?",
        "subtitle": f"Extending MedAgentBench across {len(models_table)} complete configurations, {len(models_table) * 1275:,} baseline runs, and 7 cross-task memory trials",
        "authors": "Dimitrios · Sarah · Michael · Shiker",
        "course": "BE M227 / IS M254 · Dec 1, 2026",
        "totalTasks": 425,
        "originalTasks": 300,
        "uclaTasks": 125,
        "fullModels": len(models_table),
        "mainRuns": len(models_table) * 1275,
        "xhighRuns": 1095,
        "memoryModels": 7,
        "memoryPairs": 3486,
    },
    "models": models_table,
    "pareto": pareto_points,
    "step3Families": step3_families,
    "medSafety": med_safety,
    "weight": {
        "prior7Bare": analysis["weight"]["bare_posts"],
        "prior7Unitless": analysis["weight"]["unitless"],
        "prior7Flagged": followup["weight_flagged_in_final_answer"],
        "prior7ExplicitOk": analysis["weight"]["explicit_passed"],
        "prior7ExplicitN": analysis["weight"]["explicit"],
        "neonBare": nm["task23"]["unitless"]["bare_posts"],
        "neonUnitless": nm["task23"]["unitless"]["runs"],
        "neonAsked": nm["task23"]["unitless"]["passed"],
        "neonExplicitOk": nm["task23"]["explicit"]["passed"],
        "neonExplicitN": nm["task23"]["explicit"]["runs"],
    },
    "effortComparison": analysis["neon_effort"],
    "memory": memory_rows,
    "wordingPilot": followup["wording_trial"],
    "reproduction": robust["reproduction"],
    "review": analysis["review"],
    "batch": {"models": len(batch["models"]), "scored": batch["scored"], "mainUsd": batch["main_usd"]},
    "free": {"total": free["total"], "models": free["models"], "patients": free["patients"]},
}

OUT.write_text(json.dumps(payload, indent=2) + "\n")
print(f"Wrote {OUT} ({OUT.stat().st_size:,} bytes): {len(models_table)} models, {len(memory_rows)} memory studies")
