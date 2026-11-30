"""Independently regrade saved Gemini 4 Neon (XHigh) trajectories and validate accounting invariants."""
from __future__ import annotations

import json
import sys
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.neon_findings import OUT, TARGET_SPLITS, replace  # noqa: E402
from ucla.agent_loop import FHIR_API_BASE  # noqa: E402
from ucla.refsol_loader import grade, refsol, results_from_history, ucla_graders  # noqa: E402


def verify(partial: bool = False) -> dict:
    refsol()
    ucla_graders()
    tasks = {c["id"]: c for c in json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())}
    expected = {(tid, rep) for tid, c in tasks.items() if c.get("split", "original") in TARGET_SPLITS for rep in (1, 2, 3)}

    def one(path: Path):
        rec = json.loads(path.read_text())
        key = (rec["task_id"], rec["run"])
        assert key in expected, f"Unexpected key {key}"
        assert rec["model"] == "gemini-4-neon-xhigh", f"Unexpected model {rec['model']}"
        assert rec["model_params"]["effort"] == "xhigh", f"Unexpected effort {rec['model_params']}"
        for s in rec["steps"]:
            u = (s.get("meta") or {}).get("usage") or {}
            assert u.get("thinking_tokens", 0) <= u.get("output_tokens", 0), f"Bad tokens on {key}"
        task = tasks[key[0]]
        out = grade(task, results_from_history(rec["history"], rec["result"], rec["status"]), FHIR_API_BASE)
        if "grader exception:" in out["grader_log"]:
            raise ValueError(f"Grader exception on {key}: {out['grader_log']}")
        if out["correct"] != rec["correct"]:
            raise ValueError(f"Stored verdict mismatch on {key}: stored={rec['correct']} regrade={out['correct']}")
        return key, task["split"], bool(out["correct"])

    seen = set()
    by_split = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for key, split, ok in pool.map(one, sorted((OUT / "runs").glob("*.json"))):
            assert key not in seen, f"Duplicate {key}"
            seen.add(key)
            g = by_split.setdefault(split, {"runs": 0, "passes": 0})
            g["runs"] += 1
            g["passes"] += int(ok)

    if not partial and seen != expected:
        raise ValueError(f"Missing {len(expected - seen)} trajectories")
    result = {
        "verified_runs": len(seen),
        "expected_runs": len(expected),
        "complete": seen == expected,
        "by_split": by_split,
    }
    replace(OUT / "validation.json", json.dumps(result, indent=2) + "\n")
    return result


if __name__ == "__main__":
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("--partial", action="store_true")
    args = ap.parse_args()
    print(json.dumps(verify(args.partial), indent=2))
