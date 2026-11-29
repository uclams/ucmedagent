#!/usr/bin/env bash
# MedAgentBench on the rad server: open models served by llama.cpp on the RTX 8000s, a FHIR server that holds only
# the 98 synthetic patients, and the benchmark runner, all on 127.0.0.1. Run it from a clone of the repository:
#
#   scripts/rad/bench.sh all               set up, start servers on idle GPUs, run both models on the 71 synthetic tasks
#   scripts/rad/bench.sh doctor            GPUs 0-4, ports, container runtime, Python, disk
#   scripts/rad/bench.sh setup             Python env, upstream benchmark, llama.cpp build (separate from ~/llama.cpp)
#   scripts/rad/bench.sh fhir-up           synthetic-only FHIR server on 127.0.0.1:18090
#   scripts/rad/bench.sh up llama|gemma    model server on idle GPUs (Llama: 2 cards, port 18081; Gemma: 1 card, 18082)
#   scripts/rad/bench.sh run llama|gemma   the 71 synthetic tasks x RUNS (default 3); rerun to resume
#   scripts/rad/bench.sh status | logs | down [llama|gemma|fhir]
#   scripts/rad/bench.sh push-results      send the run files to the rad-results branch (synthetic data only)
#   scripts/rad/bench.sh gpus              which cards 0-4 are idle now, and which the models would get
#   scripts/rad/bench.sh clean-models [--yes] [--force]   delete the downloaded weights (dry run unless --yes)
#   PILOT=1 scripts/rad/bench.sh all       10 synthetic tasks x 1 run per model, to time the server first
#
# GPUs 5-9 belong to HTCondor and are never used. Processes are tracked by PID files under $MAB_STATE
# (default ~/mab-bench), so other users' servers, including llama-server jobs, are never touched.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE="${MAB_STATE:-$HOME/mab-bench}"
LOGS="$STATE/logs"
RUN="$STATE/run"
MODELS_DIR="${MAB_MODELS:-$STATE/models}"
LLAMA_SRC="${MAB_LLAMA_SRC:-$STATE/llama.cpp}"
PY="$REPO/.venv/bin/python"
ALLOWED_GPUS="0 1 2 3 4"
LLAMA_PORT=18081            # these three must match ucla/models.json and the runner's FHIR_FETCH_BASE
GEMMA_PORT=18082
FHIR_PORT=18090
UPSTREAM_COMMIT=99260117137b09f04837a8c18d18a1107efa55ae   # outputs/facts.json upstream_commit
HAPI_IMAGE="${MAB_HAPI_IMAGE:-hapiproject/hapi:v7.6.0}"   # the HAPI build inside jyxsu6/medagentbench
LLAMA_REPO="${LLAMA_REPO:-bartowski/Llama-3.3-70B-Instruct-GGUF}"
LLAMA_QUANT="${LLAMA_QUANT:-Q8_0}"
GEMMA_REPO="${GEMMA_REPO:-ggml-org/gemma-4-26B-A4B-it-GGUF}"
GEMMA_QUANT="${GEMMA_QUANT:-Q8_0}"
RUNS="${RUNS:-3}"
LLAMA_BIN=""
mkdir -p "$LOGS" "$RUN"
export NO_PROXY="127.0.0.1,localhost${NO_PROXY:+,$NO_PROXY}" no_proxy="127.0.0.1,localhost${no_proxy:+,$no_proxy}"

say()  { printf '\033[1m[bench]\033[0m %s\n' "$*"; }
warn() { printf '\033[33m[bench] %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[31m[bench] %s\033[0m\n' "$*" >&2; exit 1; }
up_url() { curl -sf -o /dev/null --max-time 10 "$1"; }

model_conf() {  # sets KEY PORT NGPU REPO_ID QUANT ALIAS CTX SLOTS for llama | gemma
  case "$1" in
    llama) KEY=llama-3.3-70b-q8-local; PORT=$LLAMA_PORT; NGPU=2; REPO_ID=$LLAMA_REPO; QUANT=$LLAMA_QUANT
           ALIAS=llama-3.3-70b-q8; CTX=${LLAMA_CTX:-98304}; SLOTS=${LLAMA_SLOTS:-4}; NEED_GB=80 ;;
    gemma) KEY=gemma-4-26b-q8-local; PORT=$GEMMA_PORT; NGPU=1; REPO_ID=$GEMMA_REPO; QUANT=$GEMMA_QUANT
           ALIAS=gemma-4-26b-q8; CTX=${GEMMA_CTX:-98304}; SLOTS=${GEMMA_SLOTS:-4}; NEED_GB=30 ;;
    *) die "unknown model '$1' (llama or gemma)" ;;
  esac
}

# ---- GPUs and ports -----------------------------------------------------------------------------------------------
gpu_table() {
  if ! command -v nvidia-smi >/dev/null 2>&1; then warn "nvidia-smi not found: no NVIDIA driver on this machine"; return 0; fi
  nvidia-smi --query-gpu=index,name,memory.used,memory.total,utilization.gpu --format=csv,noheader | sed 's/^/  /'
}

free_gpus() {  # idle GPUs among 0-4: no compute process and under 1 GiB in use
  command -v nvidia-smi >/dev/null || die "nvidia-smi not found"
  local busy idx uuid used
  busy=$(nvidia-smi --query-compute-apps=gpu_uuid --format=csv,noheader 2>/dev/null || true)
  while IFS=', ' read -r idx uuid used; do
    case " $ALLOWED_GPUS " in *" $idx "*) ;; *) continue ;; esac
    if [ -n "$busy" ] && grep -qF "$uuid" <<<"$busy"; then continue; fi
    [ "${used%.*}" -lt "${GPU_IDLE_MIB:-1024}" ] || continue
    echo "$idx"
  done < <(nvidia-smi --query-gpu=index,uuid,memory.used --format=csv,noheader,nounits)
}

choose_gpus() {  # model count -> comma list of GPU indices
  local override="" g list="" n=0
  case "$1" in llama) override=${LLAMA_GPUS:-} ;; gemma) override=${GEMMA_GPUS:-} ;; esac
  if [ -n "$override" ]; then
    local idle
    idle=" $(free_gpus | tr '\n' ' ' || true)"
    for g in ${override//,/ }; do
      case " $ALLOWED_GPUS " in *" $g "*) ;; *) die "GPU $g is not allowed: use 0-4 (HTCondor owns 5-9)" ;; esac
      case "$idle" in *" $g "*) ;; *) die "GPU $g is busy right now (idle among 0-4: ${idle# }); pick idle cards or wait" ;; esac
    done
    echo "$override"
    return
  fi
  for g in $(free_gpus); do
    [ "$n" -lt "$2" ] || break
    list="${list:+$list,}$g"
    n=$((n + 1))
  done
  [ "$n" -ge "$2" ] || die "$1 needs $2 idle GPU(s) among 0-4; idle now: ${list:-none}. See 'bench.sh doctor' or set LLAMA_GPUS / GEMMA_GPUS."
  echo "$list"
}

port_in_use() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

wait_http() {  # url seconds [pid]
  local waited=0
  until up_url "$1"; do
    if [ -n "${3:-}" ] && ! kill -0 "$3" 2>/dev/null; then return 1; fi
    [ "$waited" -lt "$2" ] || return 1
    sleep 5
    waited=$((waited + 5))
  done
}

alive() { [ -f "$RUN/$1.pid" ] && kill -0 "$(cat "$RUN/$1.pid")" 2>/dev/null; }

# ---- setup --------------------------------------------------------------------------------------------------------
find_python() {
  local c
  for c in python3.13 python3.12 python3.11 python3.10 python3; do
    command -v "$c" >/dev/null 2>&1 || continue
    if "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' 2>/dev/null; then command -v "$c"; return 0; fi
  done
  return 1
}

setup_python() {
  local base deps="requests openai python-dateutil huggingface_hub"
  if [ ! -x "$PY" ]; then
    if base=$(find_python) && "$base" -m venv "$REPO/.venv" 2>/dev/null; then
      say "created .venv with $("$PY" -V 2>&1)"
    else
      rm -rf "$REPO/.venv"
      if ! command -v uv >/dev/null 2>&1; then
        say "installing uv into ~/.local/bin (no usable Python 3.10+ venv)"
        curl -LsSf https://astral.sh/uv/install.sh | sh
        export PATH="$HOME/.local/bin:$PATH"
      fi
      uv venv -q --python 3.11 "$REPO/.venv"
    fi
  fi
  if "$PY" -m pip --version >/dev/null 2>&1; then
    "$PY" -m pip install -q --upgrade $deps
  else
    uv pip install -q --python "$PY" $deps
  fi
}

setup_upstream() {
  local d="$REPO/benchmark"
  [ -d "$d/.git" ] || git clone -q https://github.com/stanfordmlgroup/MedAgentBench.git "$d"
  git -C "$d" cat-file -e "$UPSTREAM_COMMIT^{commit}" 2>/dev/null || git -C "$d" fetch -q origin
  git -C "$d" -c advice.detachedHead=false checkout -q "$UPSTREAM_COMMIT"
  [ -f "$d/data/medagentbench/funcs_v1.json" ] || die "the upstream benchmark checkout in $d is incomplete"
}

resolve_llama_bin() {
  if [ -n "${MAB_LLAMA_SERVER:-}" ]; then
    LLAMA_BIN=$MAB_LLAMA_SERVER
  elif [ -x "$LLAMA_SRC/build/bin/llama-server" ]; then
    LLAMA_BIN="$LLAMA_SRC/build/bin/llama-server"
  else
    die "llama-server is not built yet: run 'bench.sh setup' (or set MAB_LLAMA_SERVER to an existing binary)"
  fi
  [ -x "$LLAMA_BIN" ] || die "$LLAMA_BIN is not executable"
}

setup_llamacpp() {  # a recent build (Gemma 4 needs one) in its own checkout; ~/llama.cpp keeps serving other jobs
  if [ -n "${MAB_LLAMA_SERVER:-}" ]; then resolve_llama_bin; return; fi
  [ -d "$LLAMA_SRC/.git" ] || git clone -q https://github.com/ggml-org/llama.cpp "$LLAMA_SRC"
  git -C "$LLAMA_SRC" pull -q --ff-only || warn "could not update $LLAMA_SRC; building the checkout as it is"
  local opts=(-DGGML_CUDA=ON -DCMAKE_BUILD_TYPE=Release -DCMAKE_CUDA_ARCHITECTURES=75 -DLLAMA_CURL=OFF -DLLAMA_BUILD_TESTS=OFF)
  local cache="$HOME/llama.cpp/build/CMakeCache.txt" k v
  if [ -f "$cache" ]; then  # reuse the compilers the working ~/llama.cpp build found (see SERVER_RUNBOOK.md there)
    for k in CMAKE_CUDA_COMPILER CMAKE_CUDA_HOST_COMPILER CMAKE_C_COMPILER CMAKE_CXX_COMPILER; do
      v=$(sed -n "s/^$k:[A-Z]*=//p" "$cache" | head -1)
      if [ -n "$v" ]; then opts+=("-D$k=$v"); fi
    done
  fi
  say "building llama-server in $LLAMA_SRC (first build takes 10-20 minutes; log: $LOGS/llama-build.log)"
  cmake -S "$LLAMA_SRC" -B "$LLAMA_SRC/build" "${opts[@]}" >"$LOGS/llama-build.log" 2>&1 \
    || die "cmake configure failed; see $LOGS/llama-build.log (is CUDA on PATH? compare SERVER_RUNBOOK.md)"
  cmake --build "$LLAMA_SRC/build" --target llama-server -j "$(nproc)" >>"$LOGS/llama-build.log" 2>&1 \
    || die "llama-server build failed; see $LOGS/llama-build.log"
  resolve_llama_bin
}

setup() {
  setup_python
  setup_upstream
  setup_llamacpp
  say "setup done: $("$PY" -V 2>&1), upstream $UPSTREAM_COMMIT, $LLAMA_BIN"
}

# ---- models -------------------------------------------------------------------------------------------------------
download_model() {  # repo quant need_gb -> prints the GGUF path (the first part when split)
  local dir="$MODELS_DIR/${1//\//__}" have avail
  mkdir -p "$dir"
  have=$(find "$dir" -name '*.gguf' ! -iname '*mmproj*' 2>/dev/null | grep -ci -- "$2" || true)
  if [ "$have" -eq 0 ]; then
    avail=$(( $(df -Pk "$dir" | awk 'NR==2 {print $4}') / 1048576 ))
    [ "$avail" -ge "$3" ] || die "need ~$3 GB free for $1 $2 in $dir, have $avail GB; point MAB_MODELS at a bigger disk"
    say "downloading $1 ($2, ~$3 GB) to $dir" >&2
  fi
  "$PY" - "$1" "$2" "$dir" <<'EOF' >&2
import sys
from huggingface_hub import list_repo_files, snapshot_download
repo, quant, out = sys.argv[1:]
files = [f for f in list_repo_files(repo) if f.endswith(".gguf") and quant.lower() in f.lower() and "mmproj" not in f.lower()]
if not files:
    sys.exit(f"no {quant} GGUF in {repo}: set LLAMA_REPO/LLAMA_QUANT or GEMMA_REPO/GEMMA_QUANT (and HF_TOKEN for gated repos)")
snapshot_download(repo, allow_patterns=files, local_dir=out)
EOF
  find "$dir" -name '*.gguf' ! -iname '*mmproj*' | grep -i -- "$2" | sort | head -1
}

up() {
  model_conf "$1"
  [ -x "$PY" ] || die "run 'bench.sh setup' first"
  [ -n "$LLAMA_BIN" ] || resolve_llama_bin
  if alive "$1"; then say "$1 is already running on GPU(s) $(cat "$RUN/$1.gpus"), 127.0.0.1:$PORT"; return 0; fi
  if port_in_use "$PORT"; then die "port $PORT is in use by another program"; fi
  local gpus file ts=1 i pid
  gpus=$(choose_gpus "$1" "$NGPU")
  file=$(download_model "$REPO_ID" "$QUANT" "$NEED_GB")
  [ -n "$file" ] || die "no $QUANT GGUF found for $REPO_ID"
  local args=(-m "$file" --alias "$ALIAS" --host 127.0.0.1 --port "$PORT" -ngl 999 -c "$CTX" -np "$SLOTS"
              -fa on -ctk q8_0 -ctv q8_0 --jinja)
  if [ "$NGPU" -gt 1 ]; then
    for ((i = 1; i < NGPU; i++)); do ts="$ts,1"; done
    args+=(--split-mode layer --tensor-split "$ts")
  fi
  say "starting $1 ($(basename "$file")) on GPU(s) $gpus at 127.0.0.1:$PORT: $SLOTS slots x $((CTX / SLOTS)) tokens"
  CUDA_VISIBLE_DEVICES=$gpus nohup "$LLAMA_BIN" "${args[@]}" >"$LOGS/$1.log" 2>&1 &
  pid=$!
  echo "$pid" >"$RUN/$1.pid"
  echo "$gpus" >"$RUN/$1.gpus"
  say "loading the model (a few minutes for 70B)…"
  if ! wait_http "http://127.0.0.1:$PORT/health" 3600 "$pid"; then
    tail -n 25 "$LOGS/$1.log" >&2 || true
    down_one "$1"
    die "$1 did not come up; full log: $LOGS/$1.log"
  fi
  say "$1 ready"
  nvidia-smi --query-gpu=index,memory.used,memory.total --format=csv,noheader -i "$gpus" | sed 's/^/  /'
}

# ---- FHIR (synthetic patients only) -------------------------------------------------------------------------------
container_runtime() {
  if [ -n "${MAB_FHIR_RUNTIME:-}" ]; then echo "$MAB_FHIR_RUNTIME"
  elif command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then echo docker
  elif command -v podman >/dev/null 2>&1; then echo podman
  elif command -v apptainer >/dev/null 2>&1; then echo apptainer
  elif command -v singularity >/dev/null 2>&1; then echo singularity
  else return 1; fi
}

fhir_count() {
  # no-cache: HAPI reuses search results for 60 s, which would return the count from before loading
  curl -sf --max-time 60 -H 'Cache-Control: no-cache' "http://127.0.0.1:$FHIR_PORT/fhir/$1?_summary=count&_format=json" \
    | "$PY" -c 'import sys, json; print(json.load(sys.stdin).get("total", -1))' || echo -1
}

fhir_up() {
  [ -x "$PY" ] || die "run 'bench.sh setup' first"
  local base="http://127.0.0.1:$FHIR_PORT/fhir" rt n
  if up_url "$base/metadata"; then
    say "FHIR already up at $base"
  else
    if port_in_use "$FHIR_PORT"; then die "port $FHIR_PORT is in use by another program"; fi
    rt=$(container_runtime) || die "no docker, podman, apptainer or singularity: the FHIR server needs one (scripts/rad/README.md)"
    mkdir -p "$STATE/fhir/data"
    cp "$REPO/scripts/rad/fhir/application.yaml" "$STATE/fhir/application.yaml"
    case "$rt" in
      docker | podman)
        local userns=()
        if [ "$rt" = podman ]; then userns=(--userns=keep-id); fi  # rootless podman: write /data as this user
        "$rt" rm -f mab-fhir-bench >/dev/null 2>&1 || true
        "$rt" run -d --name mab-fhir-bench ${userns[@]+"${userns[@]}"} --user "$(id -u):$(id -g)" -p "127.0.0.1:$FHIR_PORT:8080" \
          -e SPRING_CONFIG_LOCATION=file:///configs/application.yaml \
          -v "$STATE/fhir/application.yaml:/configs/application.yaml:ro" -v "$STATE/fhir/data:/data" "$HAPI_IMAGE" >/dev/null
        ;;
      apptainer | singularity)
        [ -f "$STATE/fhir/hapi.sif" ] || "$rt" pull "$STATE/fhir/hapi.sif" "docker://$HAPI_IMAGE"
        nohup "$rt" run --cleanenv --pwd /app \
          --env SPRING_CONFIG_LOCATION=file:///configs/application.yaml --env SERVER_PORT="$FHIR_PORT" --env SERVER_ADDRESS=127.0.0.1 \
          --bind "$STATE/fhir/application.yaml:/configs/application.yaml" --bind "$STATE/fhir/data:/data" \
          "$STATE/fhir/hapi.sif" >"$LOGS/fhir.log" 2>&1 &
        echo $! >"$RUN/fhir.pid"
        ;;
      *) die "unsupported MAB_FHIR_RUNTIME '$rt'" ;;
    esac
    echo "$rt" >"$RUN/fhir.runtime"
    say "starting HAPI FHIR ($HAPI_IMAGE, $rt) at $base; the first start takes a few minutes…"
    wait_http "$base/metadata" 900 || die "FHIR did not come up (see $LOGS/fhir.log or '$rt logs mab-fhir-bench')"
  fi
  n=$(fhir_count Patient)
  if [ "$n" != 98 ]; then
    [ "$n" = 0 ] || die "FHIR at $base holds $n patients; expected none or exactly the 98 synthetic ones"
    say "loading the 98 synthetic patients"
    "$PY" "$REPO/scripts/synth_patients.py" --fhir "$base/"
    n=$(fhir_count Patient)
  fi
  [ "$n" = 98 ] || die "FHIR at $base holds $n patients after loading; expected 98"
  say "FHIR ready: the 98 synthetic patients at $base"
}

# ---- benchmark ----------------------------------------------------------------------------------------------------
synthetic_ids() {
  (cd "$REPO" && "$PY" -c 'import json; t = json.load(open("ucla/tasks/ucla_tasks_v1.json")); print(" ".join(x["id"] for x in t if str(x.get("eval_MRN", "")).startswith("S9")))')
}

run_model() {
  model_conf "$1"
  up_url "http://127.0.0.1:$PORT/health" || die "the $1 server is not up: bench.sh up $1"
  up_url "http://127.0.0.1:$FHIR_PORT/fhir/metadata" || die "FHIR is not up: bench.sh fhir-up"
  local ids
  ids=$(synthetic_ids)
  if [ "${PILOT:-0}" = 1 ]; then
    local arr=() n=0 t
    read -ra arr <<<"$ids"
    ids=""
    for t in "${arr[@]}"; do
      [ "$n" -lt 10 ] || break
      ids="${ids:+$ids }$t"
      n=$((n + 1))
    done
    RUNS=1
    say "PILOT: the first $n synthetic tasks, 1 run each; these records count toward the full run"
  fi
  say "running $KEY on $(wc -w <<<"$ids" | tr -d ' ') synthetic tasks x $RUNS (resumable; log: $LOGS/run-$KEY.log)"
  # Prompts and stored URLs keep http://localhost:8080/fhir/ (as in every other run); requests go to this FHIR server.
  # shellcheck disable=SC2086
  (cd "$REPO" && FHIR_API_BASE=http://localhost:8080/fhir/ FHIR_FETCH_BASE="http://127.0.0.1:$FHIR_PORT/fhir/" \
    "$PY" scripts/run.py --models "$KEY" --tasks ucla --ids $ids --runs "$RUNS" --no-grade) 2>&1 | tee -a "$LOGS/run-$KEY.log"
}

# ---- status, stop, results ----------------------------------------------------------------------------------------
status() {
  local m f k
  for m in llama gemma; do
    model_conf "$m"
    if alive "$m"; then
      printf '  %-6s up    GPU(s) %s  127.0.0.1:%s  %s\n' "$m" "$(cat "$RUN/$m.gpus")" "$PORT" \
        "$(up_url "http://127.0.0.1:$PORT/health" && echo ready || echo loading)"
    else
      printf '  %-6s down\n' "$m"
    fi
  done
  if up_url "http://127.0.0.1:$FHIR_PORT/fhir/metadata"; then echo "  fhir   up    127.0.0.1:$FHIR_PORT"; else echo "  fhir   down"; fi
  for k in llama-3.3-70b-q8-local gemma-4-26b-q8-local; do
    f="$REPO/outputs/runs/$k.jsonl"
    if [ -f "$f" ]; then echo "  $k: $(grep -c . "$f") runs recorded"; fi
  done
  gpu_table
}

down_one() {
  local pid
  [ -f "$RUN/$1.pid" ] || return 0
  pid=$(cat "$RUN/$1.pid")
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
    for _ in $(seq 30); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    kill -9 "$pid" 2>/dev/null || true
  fi
  rm -f "$RUN/$1.pid" "$RUN/$1.gpus"
  say "stopped $1"
}

fhir_down() {
  local rt
  rt=$(cat "$RUN/fhir.runtime" 2>/dev/null || true)
  case "$rt" in
    docker | podman) "$rt" rm -f mab-fhir-bench >/dev/null 2>&1 && say "stopped FHIR" ;;
    apptainer | singularity) down_one fhir ;;
  esac
  rm -f "$RUN/fhir.runtime"
}

down() {
  case "${1:-all}" in
    llama | gemma) down_one "$1" ;;
    fhir) fhir_down ;;
    all) down_one llama; down_one gemma; fhir_down ;;
    *) die "usage: bench.sh down [llama|gemma|fhir]" ;;
  esac
}

push_results() {  # one commit on origin/rad-results holding the run files; the working tree is left alone
  local files=() k f idx tree parent commit branch=rad-results
  for k in llama-3.3-70b-q8-local gemma-4-26b-q8-local; do
    if [ -f "$REPO/outputs/runs/$k.jsonl" ]; then files+=("outputs/runs/$k.jsonl"); fi
  done
  [ ${#files[@]} -gt 0 ] || die "no local-model run files yet"
  for f in "${files[@]}"; do  # synthetic patients are S9000001-S9000098; anything else stops the push
    if grep -qE '(^|[^0-9A-Za-z])S[0-8][0-9]{6}([^0-9]|$)' "$REPO/$f"; then die "$f mentions a non-synthetic MRN; not pushing"; fi
  done
  idx="$STATE/results.index"
  rm -f "$idx"
  for f in "${files[@]}"; do
    GIT_INDEX_FILE="$idx" git -C "$REPO" update-index --add --cacheinfo "100644,$(git -C "$REPO" hash-object -w "$REPO/$f"),$f"
  done
  tree=$(GIT_INDEX_FILE="$idx" git -C "$REPO" write-tree)
  rm -f "$idx"
  git -C "$REPO" fetch -q origin "$branch" 2>/dev/null || true
  parent=$(git -C "$REPO" rev-parse -q --verify "refs/remotes/origin/$branch" 2>/dev/null || true)
  commit=$(GIT_AUTHOR_NAME="${GIT_AUTHOR_NAME:-$(git -C "$REPO" config user.name || echo 'rad bench')}" \
           GIT_AUTHOR_EMAIL="${GIT_AUTHOR_EMAIL:-$(git -C "$REPO" config user.email || echo 'rad-bench@localhost')}" \
           GIT_COMMITTER_NAME="${GIT_COMMITTER_NAME:-$(git -C "$REPO" config user.name || echo 'rad bench')}" \
           GIT_COMMITTER_EMAIL="${GIT_COMMITTER_EMAIL:-$(git -C "$REPO" config user.email || echo 'rad-bench@localhost')}" \
           git -C "$REPO" commit-tree "$tree" ${parent:+-p "$parent"} \
             -m "Local-model runs from the rad server, $(date -u +%Y-%m-%d)" \
             -m "Synthetic tasks only, ungraded; scripts/rad/pull_results.sh grades them on the Mac.")
  if [ "${MAB_DRY_RUN:-0}" = 1 ]; then
    say "dry run: commit $commit would go to origin/$branch with:"
    git -C "$REPO" ls-tree -r --name-only "$commit" | sed 's/^/  /'
    return 0
  fi
  git -C "$REPO" push -q origin "$commit:refs/heads/$branch"
  say "pushed ${files[*]} to origin/$branch ($commit)"
}

all() {
  local free n rc=0 p1 p2
  doctor || true
  setup
  fhir_up
  if [ -n "${LLAMA_GPUS:-}${GEMMA_GPUS:-}" ]; then n=3; else free=$(free_gpus); n=$(wc -w <<<"$free" | tr -d ' '); fi
  if [ "$n" -ge 3 ]; then
    up llama
    up gemma
    run_model llama & p1=$!
    run_model gemma & p2=$!
    wait "$p1" || rc=1
    wait "$p2" || rc=1
  elif [ "$n" -eq 2 ]; then
    up llama && run_model llama || rc=1
    down_one llama
    up gemma && run_model gemma || rc=1
  elif [ "$n" -eq 1 ]; then
    warn "only one idle GPU among 0-4: running Gemma now. Llama 70B at 8-bit needs two; rerun 'bench.sh all' later."
    up gemma && run_model gemma || rc=1
  else
    die "no idle GPU among 0-4 right now (bench.sh doctor)"
  fi
  down_one llama
  down_one gemma
  say "run files: outputs/runs/llama-3.3-70b-q8-local.jsonl, outputs/runs/gemma-4-26b-q8-local.jsonl (ungraded)"
  say "next: scripts/rad/bench.sh push-results; on the Mac scripts/rad/pull_results.sh; then scripts/rad/bench.sh down all and clean-models"
  return "$rc"
}

doctor() {
  local p dir
  say "GPUs (0-4 usable; 5-9 belong to HTCondor)"
  gpu_table
  say "idle among 0-4: $(free_gpus | paste -sd, - || true)"
  for p in $LLAMA_PORT $GEMMA_PORT $FHIR_PORT 8080 18080; do
    printf '  port %-6s %s\n' "$p" "$(port_in_use "$p" && echo 'in use' || echo free)"
  done
  printf '  container runtime for FHIR: %s\n' "$(container_runtime || echo 'none found (needed)')"
  printf '  RAM available: %s\n' "$(awk '/MemAvailable/ {printf "%d GB", $2/1048576}' /proc/meminfo 2>/dev/null || echo unknown)"
  printf '  python 3.10+: %s\n' "$(find_python || echo 'none (uv will install 3.11)')"
  printf '  cmake: %s   nvcc: %s\n' "$(command -v cmake || echo missing)" \
    "$(command -v nvcc || sed -n 's/^CMAKE_CUDA_COMPILER:[A-Z]*=//p' "$HOME/llama.cpp/build/CMakeCache.txt" 2>/dev/null || echo missing)"
  dir=$MODELS_DIR
  while [ ! -d "$dir" ]; do dir=$(dirname "$dir"); done
  printf '  free disk at %s: %s GB (models need ~110)\n' "$MODELS_DIR" "$(( $(df -Pk "$dir" | awk 'NR==2 {print $4}') / 1048576 ))"
  printf '  HF_TOKEN: %s\n' "$([ -n "${HF_TOKEN:-}" ] && echo set || echo 'not set (only needed for gated repos)')"
}

show_gpus() {
  local idle c n=0 l="" g=""
  idle=$(free_gpus | paste -sd' ' - || true)
  say "idle among 0-4: ${idle:-none}"
  for c in $idle; do
    n=$((n + 1))
    if [ "$n" -le 2 ]; then l="${l:+$l,}$c"; elif [ "$n" -eq 3 ]; then g=$c; fi
  done
  if [ "$n" -ge 2 ]; then say "llama 70B would get cards $l"; else say "llama 70B needs 2 idle cards: not enough right now"; fi
  if [ "$n" -ge 3 ]; then say "gemma 26B would get card $g (both models run at once)"
  elif [ "$n" -eq 2 ]; then say "gemma 26B would run after llama finishes, on the same cards"
  elif [ "$n" -eq 1 ]; then say "gemma 26B would get card $idle"
  else say "gemma 26B: no idle card"; fi
  if [ -n "${LLAMA_GPUS:-}${GEMMA_GPUS:-}" ]; then say "pins are set (LLAMA_GPUS=${LLAMA_GPUS:-} GEMMA_GPUS=${GEMMA_GPUS:-}) and override this"; fi
}

# Deletes each model's downloaded weights only when its run file is on GitHub (origin/rad-results) unchanged.
clean_models() {
  local yes=0 force=0 a m d f local_blob remote_blob
  local todo=()
  for a in "$@"; do
    case "$a" in
      --yes) yes=1 ;;
      --force) force=1 ;;
      *) die "usage: bench.sh clean-models [--yes] [--force]" ;;
    esac
  done
  for m in llama gemma; do
    if alive "$m"; then die "the $m server is running: bench.sh down $m first"; fi
  done
  git -C "$REPO" fetch -q origin rad-results 2>/dev/null || warn "could not refresh origin/rad-results from GitHub; using the copy already here"
  for m in llama gemma; do
    model_conf "$m"
    local present=0
    for d in "$MODELS_DIR/${REPO_ID//\//__}" "$HOME/.cache/huggingface/hub/models--${REPO_ID//\//--}"; do
      if [ -e "$d" ]; then present=1; fi
    done
    if [ "$present" -ne 1 ]; then continue; fi
    if [ "$force" -ne 1 ]; then
      f="$REPO/outputs/runs/$KEY.jsonl"
      if [ ! -f "$f" ]; then
        say "$m: no $KEY.jsonl in this checkout, so its weights are kept"
        continue
      fi
      local_blob=$(git -C "$REPO" hash-object "$f")
      remote_blob=$(git -C "$REPO" rev-parse -q --verify "origin/rad-results:outputs/runs/$KEY.jsonl" 2>/dev/null || echo none)
      if [ "$local_blob" != "$remote_blob" ]; then
        say "$m: origin/rad-results does not hold this exact run file, so its weights are kept (run push-results, then try again)"
        continue
      fi
    fi
    todo+=("$m")
  done
  if [ "${#todo[@]}" -eq 0 ]; then say "nothing to delete"; return 0; fi
  for m in "${todo[@]}"; do
    model_conf "$m"
    for d in "$MODELS_DIR/${REPO_ID//\//__}" "$HOME/.cache/huggingface/hub/models--${REPO_ID//\//--}"; do
      if [ -e "$d" ]; then du -sh "$d" | sed 's/^/  /'; fi
    done
  done
  if [ "$yes" -ne 1 ]; then
    say "dry run: the folders above would be deleted; add --yes to delete them"
    return 0
  fi
  for m in "${todo[@]}"; do
    model_conf "$m"
    for d in "$MODELS_DIR/${REPO_ID//\//__}" "$HOME/.cache/huggingface/hub/models--${REPO_ID//\//--}"; do
      if [ ! -e "$d" ]; then continue; fi
      case "$d" in
        "$MODELS_DIR"/*|"$HOME"/.cache/huggingface/hub/models--*) rm -rf -- "$d"; say "deleted $d" ;;
        *) die "refusing to delete $d" ;;
      esac
    done
  done
  df -h "$MODELS_DIR" 2>/dev/null | sed 's/^/  /' || true
}

cmd=${1:-help}
shift || true
case "$cmd" in
  all) all ;;
  doctor) doctor ;;
  setup) setup ;;
  fhir-up) fhir_up ;;
  up) [ $# -ge 1 ] || die "usage: bench.sh up llama|gemma"; up "$1" ;;
  run) [ $# -ge 1 ] || die "usage: bench.sh run llama|gemma"; run_model "$1" ;;
  status) status ;;
  logs) tail -n 40 -F "$LOGS"/*.log ;;
  down) down "${1:-all}" ;;
  push-results) push_results ;;
  clean-models) clean_models "$@" ;;
  gpus) show_gpus ;;
  help | -h | --help) sed -n '2,/^set -euo/p' "$0" | sed '$d; s/^# \{0,1\}//' ;;
  *) die "unknown command '$cmd' (bench.sh help)" ;;
esac
