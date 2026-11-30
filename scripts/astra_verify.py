"""Regrade saved Astra-medium trajectories and apply the study's Mg/K sensitivity analysis."""

import json
import sys
from argparse import ArgumentParser
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.astra_findings import OUT, replace
from scripts.steps12_release import LEVELS, SPLITS, sensitivity
from ucla.agent_loop import FHIR_API_BASE
from ucla.refsol_loader import grade, results_from_history


def verify(partial=False, *, model="gpt-6.2-astra", output=OUT):
    tasks = {
        c["id"]: c
        for c in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())
    }
    expected = {(tid, rep) for tid in tasks for rep in (1, 2, 3)}

    def one(path):
        rec = json.loads(path.read_text())
        key = rec["task_id"], rec["run"]
        assert (
            key in expected
            and rec["model"] == model
            and rec["model_params"]["effort"] == "medium"
        )
        task = tasks[key[0]]

        def check(result):
            out = grade(task, result, FHIR_API_BASE)
            if "grader exception:" in out["grader_log"]:
                raise ValueError(f"Grader exception checking {key}")
            return out["correct"]

        passed = check(
            results_from_history(rec["history"], rec["result"], rec["status"])
        )
        if passed != rec["correct"]:
            raise ValueError(f"Stored verdict differs on {key}")
        is_mg_k = task["split"] in SPLITS and task["base_type"] in ("task5", "task9")
        alternatives = (
            [check(sensitivity(rec, n)) for n in (1, 2, 3)] if is_mg_k else [passed] * 3
        )
        return key, task["split"], is_mg_k, passed, alternatives

    counts = {s: Counter() for s in SPLITS}
    seen = set()
    with ThreadPoolExecutor(max_workers=4) as pool:
        for key, split, mg_k, strict, alts in pool.map(
            one, sorted((output / "runs").glob("*.json"))
        ):
            assert key not in seen
            seen.add(key)
            if split in counts:
                g = counts[split]
                g["runs"] += 1
                g["strict"] += strict
                g["mg_k_runs"] += mg_k
                for field, v in zip(LEVELS, alts, strict=True):
                    g[field] += v
    if not partial and seen != expected:
        raise ValueError(f"Missing {len(expected - seen)} trajectories")
    result = {
        "verified_runs": len(seen),
        "expected_runs": len(expected),
        "complete": seen == expected,
        "steps12": counts,
    }
    if seen == expected:
        replace(output / "validation.json", json.dumps(result, indent=2) + "\n")
    return result


if __name__ == "__main__":
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("--partial", action="store_true")
    args = ap.parse_args()
    print(json.dumps(verify(args.partial)))
