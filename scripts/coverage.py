"""P1 step 4: what data each patient has.

Outputs (data/derived/):
  coverage_counts.csv  mrn, used, n_Observation, n_Condition, n_MedicationRequest, n_Procedure
  coverage_codes.csv   mrn, resource, code, display, n, latest_time, latest_value, n_24h  (patients with any data)
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import sys
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.fhir_inventory import fetch_all  # noqa: E402

OUT = ROOT / "data" / "derived"
NOW = datetime.fromisoformat("2023-11-13T10:15:00+00:00")
RES = ["Observation", "Condition", "MedicationRequest", "Procedure"]


def count(base, res, mrn):
    r = requests.get(f"{base}{res}", params={"patient": mrn, "_summary": "count", "_format": "json"}, timeout=300)
    r.raise_for_status()
    return r.json().get("total", 0)


def code_of(res: dict):
    cc = res.get("code") or res.get("medicationCodeableConcept") or {}
    c = (cc.get("coding") or [{}])[0]
    return c.get("code") or cc.get("text"), c.get("display") or cc.get("text")


def time_of(res):
    for k in ("effectiveDateTime", "authoredOn", "recordedDate", "onsetDateTime", "performedDateTime"):
        if res.get(k):
            return res[k]
    return None


def detail(base, mrn):
    rows = []
    for res in RES:
        agg = defaultdict(lambda: {"n": 0, "latest_time": None, "latest_value": None, "n_24h": 0, "display": None})
        for r in fetch_all(base, res, {"patient": mrn, "_count": 5000}):
            code, disp = code_of(r)
            a = agg[code]
            a["n"] += 1
            a["display"] = a["display"] or disp
            t = time_of(r)
            if t:
                tt = datetime.fromisoformat(t)
                if tt >= NOW - timedelta(hours=24) and tt <= NOW:
                    a["n_24h"] += 1
                if a["latest_time"] is None or tt > datetime.fromisoformat(a["latest_time"]):
                    a["latest_time"] = t
                    a["latest_value"] = (r.get("valueQuantity") or {}).get("value", r.get("valueString"))
        rows += [{"mrn": mrn, "resource": res, "code": c, **v} for c, v in agg.items()]
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fhir", default="http://localhost:8080/fhir/")
    ap.add_argument("--workers", type=int, default=8)
    a = ap.parse_args()
    pts = pd.read_csv(OUT / "patients.csv")
    with cf.ThreadPoolExecutor(a.workers) as ex:
        counts = list(ex.map(lambda m: {"mrn": m, **{f"n_{r}": count(a.fhir, r, m) for r in RES}}, pts["mrn"]))
    cdf = pts[["mrn", "used"]].merge(pd.DataFrame(counts), on="mrn")
    cdf.to_csv(OUT / "coverage_counts.csv", index=False)
    with_data = cdf[cdf[[f"n_{r}" for r in RES]].sum(axis=1) > 0]
    print(f"patients with any clinical data: {len(with_data)} (used {int(with_data.used.sum())}, held-out {int((~with_data.used).sum())})")
    with cf.ThreadPoolExecutor(a.workers) as ex:
        rows = [r for rs in ex.map(lambda m: detail(a.fhir, m), with_data["mrn"]) for r in rs]
    pd.DataFrame(rows).to_csv(OUT / "coverage_codes.csv", index=False)
    print(f"wrote {len(rows)} code rows")


if __name__ == "__main__":
    main()
