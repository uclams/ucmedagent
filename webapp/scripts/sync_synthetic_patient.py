"""Re-load ONE synthetic patient from data/synthetic/cohort.json into FHIR and refresh its webapp chart rows.

Called by the webapp after an edit (local mode only). Uses scripts/synth_patients.py's own resources() builder,
so the FHIR resources are exactly what a full `python scripts/synth_patients.py` load would produce.

  .venv/bin/python webapp/scripts/sync_synthetic_patient.py S9000001 [--fhir http://localhost:8080/fhir/] [--db postgresql://...]
  ... --record-stdin    # first write the edited record (JSON on stdin) into cohort.json, then sync

Rows whose values are unchanged keep their original representation (e.g. 4.0 stays 4.0), so git diffs of
cohort.json show only real edits.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from scripts import synth_patients as sp  # noqa: E402

TYPES = ("Observation", "Condition", "MedicationRequest", "Procedure", "ServiceRequest")


def write_record(mrn: str, new: dict):
    spec = json.loads(sp.SPEC.read_text())
    idx = next((i for i, x in enumerate(spec["patients"]) if x["mrn"] == mrn), None)
    if idx is None:
        raise SystemExit(f"{mrn} not in {sp.SPEC}")
    old = spec["patients"][idx]
    if new.get("mrn") != mrn:
        raise SystemExit("mrn mismatch")
    merged = dict(old)
    for k, v in new.items():
        if isinstance(v, list) and isinstance(old.get(k), list):
            pool = list(old[k])
            rows = []
            for row in v:  # reuse the old row object when equal (4 == 4.0) to keep its formatting
                hit = next((o for o in pool if o == row), None)
                if hit is not None:
                    pool.remove(hit)
                rows.append(hit if hit is not None else row)
            merged[k] = rows
        elif k in old and old[k] == v:
            merged[k] = old[k]
        else:
            merged[k] = v
    spec["patients"][idx] = merged
    tmp = sp.SPEC.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(spec, indent=1))
    tmp.replace(sp.SPEC)
    print("cohort.json updated")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mrn")
    ap.add_argument("--fhir", default=os.environ.get("FHIR_API_BASE", sp.BASE))
    ap.add_argument("--db", default=os.environ.get("DATABASE_URL"))
    ap.add_argument("--record-stdin", action="store_true")
    a = ap.parse_args()
    if not a.mrn.startswith("S9"):
        raise SystemExit("refusing: not a synthetic MRN")
    if a.record_stdin:
        write_record(a.mrn, json.loads(sys.stdin.read()))
    cohort = json.loads(sp.SPEC.read_text())["patients"]
    p = next((x for x in cohort if x["mrn"] == a.mrn), None)
    if p is None:
        raise SystemExit(f"{a.mrn} not in {sp.SPEC}")
    tag = f"{sp.TAG['system']}|{sp.TAG['code']}"
    deleted = 0
    for t in TYPES:  # remove this patient's synthetic resources (ids may shrink if rows were deleted)
        url, params = f"{a.fhir}{t}", {"patient": a.mrn, "_tag": tag, "_count": 1000, "_elements": "id", "_format": "json"}
        ids = []
        while url:
            b = requests.get(url, params=params, timeout=120).json()
            ids += [e["resource"]["id"] for e in b.get("entry", [])]
            url, params = next((l["url"] for l in b.get("link", []) if l["relation"] == "next"), None), None
        for rid in ids:
            deleted += requests.delete(f"{a.fhir}{t}/{rid}", timeout=60).status_code in (200, 204)
    res = sp.resources(p, sp.ranges())
    for r in res:
        resp = requests.put(f"{a.fhir}{r['resourceType']}/{r['id']}", json=r, headers={"Content-Type": "application/fhir+json"}, timeout=60)
        if resp.status_code not in (200, 201):
            raise SystemExit(f"{r['resourceType']}/{r['id']}: {resp.status_code} {resp.text[:300]}")
    print(f"FHIR: deleted {deleted}, wrote {len(res)} resources for {a.mrn}")
    if a.db:
        import psycopg
        from scripts.export_web import load_charts, refresh_summaries
        with psycopg.connect(a.db) as conn:
            load_charts(conn, a.fhir, [a.mrn], 1)
            conn.execute("UPDATE patients SET has_data = EXISTS (SELECT 1 FROM chart_rows c WHERE c.mrn = %s) WHERE mrn = %s", (a.mrn, a.mrn))
            conn.commit()
            refresh_summaries(conn, [a.mrn])


if __name__ == "__main__":
    main()
