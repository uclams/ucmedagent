#!/usr/bin/env bash
# On the Mac: fetch the local-model run files the rad server pushed (scripts/rad/bench.sh push-results), grade them
# against the local FHIR server (it holds the same synthetic patients), and refresh metrics, figures and the deck.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
git fetch -q origin rad-results || { echo "origin has no rad-results branch yet (run bench.sh push-results on the server)"; exit 1; }
keys=()
for k in llama-3.3-70b-q8-local gemma-4-26b-q8-local; do
  if git cat-file -e "origin/rad-results:outputs/runs/$k.jsonl" 2>/dev/null; then
    git show "origin/rad-results:outputs/runs/$k.jsonl" >"outputs/runs/$k.jsonl"
    keys+=("$k")
    echo "fetched outputs/runs/$k.jsonl ($(grep -c . "outputs/runs/$k.jsonl") runs)"
  fi
done
[ ${#keys[@]} -gt 0 ] || { echo "no local-model run files on origin/rad-results"; exit 1; }
curl -sf -o /dev/null --max-time 20 http://localhost:8080/fhir/metadata || { echo "start the local FHIR server first (docker start mab-fhir)"; exit 1; }
.venv/bin/python scripts/regrade.py --models "${keys[@]}"
make analyze
echo "To add them to ucmedagent.com: .venv/bin/python scripts/publish_runs.py --model <key> (dry run), then add --apply"
