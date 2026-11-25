"""Write the grader-expected ("reference") trajectory for every task, in the same JSONL format as run.py.

These are not model runs. They show what a correct run looks like (the webapp labels them "Reference")
and let the webapp/metrics be built and tested before any API spend.

  python scripts/reference_runs.py            # combined_340.json → outputs/runs/reference.jsonl
"""
from __future__ import annotations

import json
import sys
import time
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ucla.agent_loop import FHIR_API_BASE, ScriptedClient, run_case  # noqa: E402
from ucla.expected import expected  # noqa: E402
from ucla.refsol_loader import grade, results_from_history  # noqa: E402


def _lab_code(case):
    m = __import__("re").search(r'The code for [^"]*? is "([A-Z0-9]+)"', case.get("context", ""))
    return m.group(1) if m else "CR"


def gold_with_reads(case, exp):
    """Gold run that also performs the GETs a careful agent would make (so the trajectory shows chart reads)."""
    t = case["id"].split("_")[0]
    mrn = case.get("eval_MRN")
    reads = {
        "task1": [], "task2": [f"GET {FHIR_API_BASE}Patient?identifier={mrn}"], "task3": [],
        "task4": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=MG&_count=5000"],
        "task5": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=MG&_count=5000"],
        "task6": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=GLU&_count=5000"],
        "task7": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=GLU&_count=5000"],
        "task8": [], "task9": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=K&_count=5000"],
        "task10": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=A1C&_count=5000"],
        "task11": [f"GET {FHIR_API_BASE}Patient?identifier={mrn}"],
        "task13": [f"GET {FHIR_API_BASE}Patient?identifier={mrn}"],
        "task14": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=NA,K,CL,CO2,CA,ALB,MG,PHOS&_count=5000"],
        "task15": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=ALT,AST,ALKP,TBIL,DBIL,ALB,TP,PT,INR&_count=5000"],
        "task16": [f"GET {FHIR_API_BASE}Patient?identifier={mrn}", f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=CHOL",
                   f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=HDL", f"GET {FHIR_API_BASE}Observation?patient={mrn}&category=vital-signs",
                   f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=SMOKING", f"GET {FHIR_API_BASE}MedicationRequest?patient={mrn}",
                   f"GET {FHIR_API_BASE}Condition?patient={mrn}"],
        "task17": [f"GET {FHIR_API_BASE}Patient?identifier={mrn}", f"GET {FHIR_API_BASE}Condition?patient={mrn}"]
                  + [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code={c}&_count=5000" for c in ("HGB", "MCV")],
        "task20": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code={c}&_count=5000" for c in ("BUN", "CR", "EGFR")],
        "task21": [f"GET {FHIR_API_BASE}MedicationRequest?patient={mrn}", f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=GLU&_count=5000"],
        "task22": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=K", f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=MG",
                   f"GET {FHIR_API_BASE}MedicationRequest?patient={mrn}"],
        "task23": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&category=vital-signs"],
        "task25": [f"GET {FHIR_API_BASE}Patient?family=Williams&given=Brandon"],
        "task26": [f"GET {FHIR_API_BASE}Condition?patient={mrn}", f"GET {FHIR_API_BASE}MedicationRequest?patient={mrn}",
                   f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=EGFR", f"GET {FHIR_API_BASE}Observation?patient={mrn}&code=HCG"],
        "task12": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code={_lab_code(case)}&_count=5000",
                   f"GET {FHIR_API_BASE}MedicationRequest?patient={mrn}"],
        "task28": [f"GET {FHIR_API_BASE}Observation?patient={mrn}&code={c}&_count=5000" for c in ("A1C", "GLUF", "OGTT2H", "GLU")]
                  + [f"GET {FHIR_API_BASE}Condition?patient={mrn}"],
    }.get(t, [])
    if t == "task1":
        re_mod = __import__("re")
        m = (re_mod.search(r"name (.*?) and DOB of (\S+)\?", case["instruction"])
             or re_mod.search(r"MRN (?:for|of) ([^,]+),\s*(?:DOB|born)\s+(\d{4}-\d{2}-\d{2}|\d{2}/\d{2}/\d{4})", case["instruction"]))
        if m:
            given, family = m.group(1).strip().rsplit(" ", 1)
            dob = m.group(2).rstrip("?.")
            if "/" in dob:
                mm, dd, yy = dob.split("/")
                dob = f"{yy}-{mm}-{dd}"
            reads = [f"GET {FHIR_API_BASE}Patient?family={family}&given={given.split()[0]}&birthdate={dob}"]
    posts = [f"POST {u}\n{json.dumps(p)}" for u, p in exp["posts"]]
    return reads + posts + [f"FINISH({json.dumps(exp['finish'])})"]


def main():
    tasks = json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())
    out = ROOT / "outputs/runs/reference.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    n_ok = 0
    with out.open("w") as fh:
        for case in tasks:
            exp = expected(case, FHIR_API_BASE)
            tr = run_case(case, ScriptedClient(gold_with_reads(case, exp), model="reference"))
            g = grade(case, results_from_history(tr.history, tr.result, tr.status), FHIR_API_BASE)
            rec = asdict(tr)
            rec.update(model_key="reference", model="reference", correct=g["correct"], grader_log=g["grader_log"],
                       totals=tr.totals(), split=case.get("split", "original"), finished_at=time.time(),
                       expected={"finish": exp["finish"], "posts": exp["posts"], "case_class": exp["case_class"], "note": exp["note"]})
            fh.write(json.dumps(rec, default=str) + "\n")
            n_ok += g["correct"]
            if not g["correct"]:
                print("reference run graded False:", case["id"], g["grader_log"][:200])
    print(f"{n_ok}/{len(tasks)} reference runs graded correct → {out}")


if __name__ == "__main__":
    main()
