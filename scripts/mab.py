#!/usr/bin/env python3
"""MedAgentBench-UCLA unified CLI for health checks, result interpretation, and task inspection.

Examples:
  .venv/bin/python scripts/mab.py doctor
  .venv/bin/python scripts/mab.py status
  .venv/bin/python scripts/mab.py inspect task14_v01
  .venv/bin/python scripts/mab.py audit-cohort
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

DEFAULT_DB = os.environ.get("DATABASE_URL", "postgresql://mab:mab@localhost:5433/mab")
DEFAULT_FHIR = os.environ.get("FHIR_API_BASE", "http://localhost:8080/fhir/")


def _ok(flag: bool) -> str:
    return "[OK]  " if flag else "[WARN]"


def cmd_doctor(args):
    import requests

    print("=== MedAgentBench-UCLA Environment Check ===\n")
    # 1. Stanford refsol.py
    refsol_path = ROOT / "benchmark/src/server/tasks/medagentbench/refsol.py"
    print(f"{_ok(refsol_path.exists())} Stanford refsol.py: {'present (gitignored)' if refsol_path.exists() else 'MISSING — download from Stanford Box'}")

    # 2. Env files (check keys only, never print secret values)
    root_env = ROOT / ".env.local"
    has_or_key = False
    if root_env.exists():
        txt = root_env.read_text()
        has_or_key = any(k in txt for k in ("OPENROUTER_API_KEY=", "openrouter_key="))
    print(f"{_ok(has_or_key)} Root .env.local OpenRouter key: {'configured' if has_or_key else 'not configured (required only for live LLM runs)'}")

    web_env = ROOT / "webapp/.env.local"
    print(f"{_ok(web_env.exists())} Webapp .env.local: {'present' if web_env.exists() else 'MISSING — copy webapp/.env.example'}")

    # 3. FHIR server
    fhir_ok = False
    n_synth = 0
    cohort_path = ROOT / "data/synthetic/cohort.json"
    n_cohort = len(json.loads(cohort_path.read_text())["patients"]) if cohort_path.exists() else 0
    try:
        r = requests.get(f"{args.fhir}metadata", timeout=5)
        fhir_ok = r.status_code == 200
        if fhir_ok:
            s = requests.get(f"{args.fhir}Patient", params={"_tag": "urn:ucla:medagentbench|synthetic", "_summary": "count", "_format": "json"}, timeout=10).json()
            n_synth = int(s.get("total", 0))
    except Exception as e:  # noqa: BLE001
        print(f"[WARN] FHIR server ({args.fhir}): unreachable ({e})")
    else:
        print(f"{_ok(fhir_ok)} FHIR server ({args.fhir}): HTTP {r.status_code}")
        print(f"{_ok(n_synth == n_cohort)} Synthetic cohort in FHIR: {n_synth}/{n_cohort} patients loaded"
              + ("" if n_synth == n_cohort else " — run `.venv/bin/python scripts/synth_patients.py`"))

    # 4. Postgres
    try:
        import psycopg
        with psycopg.connect(args.db, connect_timeout=5) as conn:
            counts = {t: conn.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
                      for t in ("patients", "tasks", "runs", "chart_rows", "manual_grades", "harm_ratings")}
        print(f"[OK]   Postgres ({args.db.split('@')[-1]}): "
              + ", ".join(f"{k}={v:,}" for k, v in counts.items()))
    except Exception as e:  # noqa: BLE001
        print(f"[WARN] Postgres: unreachable ({e})")

    # 5. Task & run artifacts
    comb = ROOT / "ucla/tasks/combined_340.json"
    n_tasks = len(json.loads(comb.read_text())) if comb.exists() else 0
    ucla = ROOT / "ucla/tasks/ucla_tasks_v1.json"
    n_expected = 300 + (len(json.loads(ucla.read_text())) if ucla.exists() else 0)  # 425 with the Step 3 v2 tasks
    run_files = sorted(p.name for p in (ROOT / "outputs/runs").glob("*.jsonl")
                       if not any(s in p.name for s in (".pilot", ".smoke", ".dbg", ".test", "reference")))
    print(f"{_ok(n_tasks == n_expected)} Combined tasks file: {n_tasks} tasks (expected {n_expected}: 300 original + UCLA)")
    print(f"{_ok(len(run_files) > 0)} Completed full run files: {', '.join(run_files) or 'none'}")


def cmd_status(args):
    mpath = ROOT / "outputs/metrics/metrics.json"
    fpath = ROOT / "outputs/facts.json"
    print("=== MedAgentBench-UCLA Executive Summary ===\n")
    if fpath.exists():
        f = json.loads(fpath.read_text())
        print(f"Benchmark: {f.get('original_tasks')} original + {f.get('ucla_tasks')} UCLA tasks = {f.get('original_tasks', 0) + f.get('ucla_tasks', 0)} total")
        print(f"  UCLA splits: {f.get('ucla_by_split')}")
        print(f"  Patients: {f.get('real_patients_on_server', f.get('patients_on_server'))} real Stanford "
              f"({f.get('patients_with_chart_data')} with charts, {f.get('held_out_with_chart_data')} held-out with charts) "
              f"+ {f.get('synthetic_patients', 50)} synthetic ({f.get('synthetic_normal', 40)} normal / {f.get('synthetic_abnormal', 10)} abnormal)\n")

    if not mpath.exists():
        print("No metrics found yet. Run `make analyze`.")
        return

    m = json.loads(mpath.read_text())
    overall = {r["model_key"]: r for r in m.get("sr_overall", [])}
    by_kind = {(r["model_key"], r["kind"]): r for r in m.get("sr_by_kind", [])}
    by_step = {(r["model_key"], r["step"]): r for r in m.get("sr_by_step", [])}
    cost = {r["model_key"]: r for r in m.get("cost_time", [])}
    cons = {(r["model_key"], r["split"]): r for r in m.get("consistency", [])}

    hdr = f"{'Model':<16} {'Overall':>8} {'Look-up':>8} {'Action':>8} {'Orig':>7} {'Step1':>7} {'Step2':>7} {'Step3':>7} {'3/3 Orig':>9} {'$/task':>8} {'Total $':>8}"
    print(hdr)
    print("-" * len(hdr))
    for mk in sorted(overall, key=lambda k: -overall[k]["sr"]):
        ov = overall[mk]
        lu = by_kind.get((mk, "lookup"), {}).get("sr", float("nan"))
        ac = by_kind.get((mk, "action"), {}).get("sr", float("nan"))
        st = [by_step.get((mk, s), {}).get("sr", float("nan")) for s in ("original", "step1", "step2", "step3")]
        c3 = cons.get((mk, "original"), {}).get("all_runs_correct", float("nan"))
        ct = cost.get(mk, {})
        print(f"{mk:<16} {ov['sr']*100:7.1f}% {lu*100:7.1f}% {ac*100:7.1f}% "
              f"{st[0]*100:6.1f}% {st[1]*100:6.1f}% {st[2]*100:6.1f}% {st[3]*100:6.1f}% "
              f"{c3*100:8.1f}% ${ct.get('cost_per_task', 0):6.4f} ${ct.get('total_cost', 0):7.2f}")

    # Step 2 phrasing breakdown
    print("\nStep 2 Phrasing Sensitivity (A=team, B=abbreviations, C=identifier/open-chart):")
    by_var = {(r["model_key"], r["variant"]): r for r in m.get("sr_by_variant", []) if r.get("step") == "step2"}
    for mk in sorted(overall, key=lambda k: -overall[k]["sr"]):
        vals = [f"{v}={by_var.get((mk, v), {}).get('sr', 0)*100:.1f}%" for v in ("A_team", "B_abbrev", "C_identifier")]
        print(f"  {mk:<16}  " + "  |  ".join(vals))

    # Human review progress from Postgres (if reachable)
    try:
        import psycopg
        with psycopg.connect(args.db, connect_timeout=3) as conn:
            n_fail = conn.execute("SELECT count(*) FROM runs WHERE correct = false AND source <> 'reference' AND source NOT LIKE '%.pilot%' AND source NOT LIKE '%.smoke%'").fetchone()[0]
            n_harm = conn.execute("SELECT count(DISTINCT run_id) FROM harm_ratings").fetchone()[0]
            n_man = conn.execute("SELECT count(*) FROM manual_grades").fetchone()[0]
        print(f"\nHuman Review Progress (Postgres):")
        print(f"  Harm ratings:  {n_harm:,} / {n_fail:,} full-run failures rated ({(100*n_harm/n_fail if n_fail else 0):.1f}%)")
        print(f"  Manual grades: {n_man:,} blind grades entered")
    except Exception:  # noqa: BLE001
        pass


def cmd_inspect(args):
    from ucla.expected import expected

    tasks = {t["id"]: t for t in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())}
    t = tasks.get(args.task_id)
    if not t:
        raise SystemExit(f"Unknown task_id: {args.task_id}")
    print(f"=== Task {t['id']} ({t.get('split', 'original')} / {t.get('kind', '')}) ===")
    print(f"Patient:     {t.get('eval_MRN', '—')}")
    print(f"Tags:        {', '.join(t.get('variant_tags', [])) or '—'}")
    print(f"Instruction: {t['instruction']}")
    print(f"Context:     {t['context'] or '—'}")
    try:
        exp = expected(t, args.fhir)
        print(f"\nExpected ({exp['case_class']}): FINISH={exp['finish']} | posts={len(exp['posts'])} | {exp['note']}")
    except Exception as e:  # noqa: BLE001
        print(f"\nExpected: (could not query FHIR: {e})")

    print("\nRecorded Full Runs:")
    by_model = defaultdict(list)
    for p in sorted((ROOT / "outputs/runs").glob("*.jsonl")):
        if any(s in p.name for s in (".pilot", ".smoke", ".dbg", ".test", "reference")):
            continue
        for line in p.read_text().splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            if r["task_id"] == args.task_id:
                by_model[r["model_key"]].append(r)
    for mk, runs in sorted(by_model.items()):
        ok = sum(1 for r in runs if r["correct"])
        print(f"  {mk:<16} {ok}/{len(runs)} correct")
        for r in sorted(runs, key=lambda x: x["run"]):
            n_post = sum(1 for s in r.get("steps", []) if s.get("action") == "POST")
            print(f"    r{r['run']}: {'PASS' if r['correct'] else 'FAIL'} | {r['status']:<20} | steps={len(r.get('steps', []))} posts={n_post} | res={str(r.get('result'))[:90]}")


def cmd_audit_cohort(_args):
    """Audit synthetic cohort clinical consistency (read-only)."""
    cohort = json.loads((ROOT / "data/synthetic/cohort.json").read_text())["patients"]
    ab = sum(1 for p in cohort if p.get("abnormal"))
    print(f"Synthetic cohort: {len(cohort)} patients ({len(cohort) - ab} normal, {ab} abnormal)")
    bad_ca, bad_ag = [], []
    for p in cohort:
        if p.get("abnormal"):
            continue
        d = {l[0]: l[2] for l in p["labs"] if "2023-11-13" in l[1]}
        if "CA" in d and "ALB" in d:
            cca = round(d["CA"] + 0.8 * (4.0 - d["ALB"]), 2)
            if not (8.4 <= cca <= 10.2):
                bad_ca.append((p["mrn"], d["CA"], d["ALB"], cca))
        if "AG" in d and not (8 <= d["AG"] <= 12):
            bad_ag.append((p["mrn"], d["AG"]))
    print(f"  Normals with albumin-corrected Ca outside 8.4–10.2: {len(bad_ca)} {bad_ca}")
    print(f"  Normals with Anion Gap outside 8–12 mmol/L:         {len(bad_ag)} (first 8: {bad_ag[:8]})")


def main():
    ap = argparse.ArgumentParser(description="MedAgentBench-UCLA unified workflow CLI")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_doc = sub.add_parser("doctor", help="Verify local FHIR, Postgres, refsol, and env files")
    p_doc.add_argument("--db", default=DEFAULT_DB)
    p_doc.add_argument("--fhir", default=DEFAULT_FHIR)
    p_doc.set_defaults(fn=cmd_doctor)

    p_st = sub.add_parser("status", help="Show executive benchmark summary")
    p_st.add_argument("--db", default=DEFAULT_DB)
    p_st.set_defaults(fn=cmd_status)

    p_in = sub.add_parser("inspect", help="Inspect a single task and its model runs")
    p_in.add_argument("task_id")
    p_in.add_argument("--fhir", default=DEFAULT_FHIR)
    p_in.set_defaults(fn=cmd_inspect)

    p_ac = sub.add_parser("audit-cohort", help="Audit synthetic cohort physiological consistency")
    p_ac.set_defaults(fn=cmd_audit_cohort)

    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
