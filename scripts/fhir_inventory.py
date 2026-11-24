"""P1 step 3: list every Patient on the FHIR server and split into used (by the 300 original tasks) vs held-out.

Outputs (data/derived/):
  patients.csv      mrn, family, given, birth_date, gender, used
  held_out.csv      same columns, used == False
  used_check.txt    comparison against the team sheet's 'Used patients (98)' list (if the xlsx is given)
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
OUT = ROOT / "data" / "derived"


def fetch_all(base: str, resource: str, params: dict) -> list[dict]:
    url = f"{base}{resource}"
    params = {**params, "_format": "json"}
    out = []
    while url:
        r = requests.get(url, params=params, timeout=300)
        r.raise_for_status()
        b = r.json()
        out += [e["resource"] for e in b.get("entry", [])]
        url = next((l["url"] for l in b.get("link", []) if l["relation"] == "next"), None)
        params = None
    return out


def mrn_of(p: dict) -> str | None:
    for ident in p.get("identifier", []):
        v = ident.get("value", "")
        if v.startswith("S"):
            return v
    return p.get("id")


def used_mrns(tasks: list[dict]) -> set[str]:
    used = set()
    for t in tasks:
        if t.get("eval_MRN"):
            used.add(t["eval_MRN"])
        if t["id"].startswith("task1_"):
            used |= {s for s in t.get("sol", []) if isinstance(s, str) and s.startswith("S")}
    return used


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fhir", default="http://localhost:8080/fhir/")
    ap.add_argument("--tasks", default=str(ROOT / "benchmark/data/medagentbench/test_data_v2.json"))
    ap.add_argument("--sheet", default=str(Path.home() / "Downloads/MedAgentBench - New task writing sheet.xlsx"))
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)

    pts = fetch_all(a.fhir, "Patient", {"_count": 1000})
    rows = []
    for p in pts:
        name = (p.get("name") or [{}])[0]
        rows.append({
            "mrn": mrn_of(p), "fhir_id": p.get("id"), "family": name.get("family"),
            "given": " ".join(name.get("given", [])), "birth_date": p.get("birthDate"), "gender": p.get("gender"),
        })
    df = pd.DataFrame(rows).sort_values("mrn")
    used = used_mrns(json.loads(Path(a.tasks).read_text()))
    df["used"] = df["mrn"].isin(used)
    df.to_csv(OUT / "patients.csv", index=False)
    df[~df["used"]].to_csv(OUT / "held_out.csv", index=False)

    lines = [f"patients on server: {len(df)}", f"used by original 300 (eval_MRN + task1 sol): {len(used)}",
             f"used MRNs not on server: {sorted(used - set(df['mrn']))}", f"held-out: {int((~df['used']).sum())}"]
    sheet = Path(a.sheet)
    if sheet.exists():
        s = pd.read_excel(sheet, sheet_name=None, header=None)
        key = next((k for k in s if k.lower().startswith("used patients")), None)
        if key:
            vals = {str(v).strip() for v in s[key].values.ravel() if str(v).strip().startswith("S") and len(str(v).strip()) == 8}
            lines += [f"sheet '{key}': {len(vals)} MRNs", f"in sheet not in tasks: {sorted(vals - used)}",
                      f"in tasks not in sheet: {sorted(used - vals)}"]
    (OUT / "used_check.txt").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
