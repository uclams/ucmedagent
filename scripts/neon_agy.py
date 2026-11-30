"""Run Gemini 4 Neon (extra-high reasoning) via Antigravity CLI (`agy`) on MedAgentBench.

Default scope matches the remaining Gemini 4 Neon worklist:
  - Step 3 (novel): 65 cases × 3 repetitions = 195 runs
  - Stanford (original): 300 cases × 3 repetitions = 900 runs
  - Total: 1,095 runs (Steps 1 & 2 already have 180/180 OpenRouter runs)

Each case runs in an isolated temporary workspace with a zero-tool custom agent, strict
permission denials, stripped API keys (no per-token API billing), and hard runtime checks
that reject any CLI tool invocation. Per-turn token usage (uncached input, cached input,
output, thinking/reasoning), latency, quota snapshots, and API-equivalent price estimates
are recorded atomically per case.

Usage:
  .venv/bin/python scripts/neon_agy.py --pilot
  .venv/bin/python scripts/neon_agy.py --workers 6
  .venv/bin/python scripts/neon_agy.py --splits novel original --workers 6
"""
from __future__ import annotations

import argparse
import concurrent.futures
import fcntl
import hashlib
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from dataclasses import asdict
from datetime import UTC, datetime
from itertools import zip_longest
from pathlib import Path
from typing import ClassVar
from urllib.parse import urlsplit

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from ucla.agent_loop import FHIR_API_BASE, run_case  # noqa: E402
from ucla.refsol_loader import grade, refsol, results_from_history, ucla_graders  # noqa: E402

MODEL = "gemini-4-neon"
MODEL_SLUG = "gemini-4-neon-xhigh"
EFFORT = "xhigh"
MODEL_KEY = "gemini-4-neon-xhigh-agy"
OUT = ROOT / "outputs/raw/neon-xhigh"

# Official Google Gemini API & OpenRouter standard paid-tier pricing for google/gemini-4-neon
# Checked 2026-11-29 via https://openrouter.ai/api/v1/models/google/gemini-4-neon/endpoints
# Output rate covers both visible response tokens and internal thinking/reasoning tokens.
RATE_INPUT = 3.00        # USD per 1M uncached input tokens
RATE_CACHE_READ = 0.15   # USD per 1M cached input read tokens (95% discount)
RATE_OUTPUT = 15.00      # USD per 1M output tokens (including thinking tokens)
RATE_FLEX_MULT = 0.50    # Batch/Flex tier is 50% of standard tier ($1.50 / $0.075 / $7.50)

PRICE_SOURCE = "https://openrouter.ai/api/v1/models/google/gemini-4-neon/endpoints (Google AI Studio / Vertex standard tier)"
BASE_INSTRUCTIONS = "Follow the benchmark instructions. Return only the requested action as text."

AGENT_MD = f"""---
name: medagentbench
description: Pure text benchmark agent with no tools.
tools: []
mainAgent: true
subagent: false
commandExecutionPolicy: off
---
{BASE_INSTRUCTIONS}
"""

AGY_SETTINGS = json.dumps({
    "toolPermission": "strict",
    "allowNonWorkspaceAccess": False,
    "useG1Credits": False,
    "permissions": {
        "deny": [
            "command(*)",
            "read_file(*)",
            "write_file(*)",
            "read_url(*)",
            "execute_url(*)",
            "download_url(*)",
            "mcp(*)",
        ]
    },
})

ENV_DROP = {
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "OPENROUTER_API_KEY",
    "openrouter_key",
    "OPENROUTER_KEY",
    "ANTHROPIC_API_KEY",
    "OPENAI_API_KEY",
    "CODEX_API_KEY",
    "VERTEX_API_KEY",
}


class QuotaPause(RuntimeError):
    """Antigravity subscription quota reached the stop floor or returned a rate/quota limit."""


def find_agy() -> str:
    default = Path.home() / ".gemini/bin/agy"
    if default.is_file() and os.access(default, os.X_OK):
        return str(default)
    found = shutil.which("agy")
    if found:
        return found
    raise RuntimeError("Antigravity CLI (`agy`) not found at ~/.gemini/bin/agy or on PATH")


def agy_version(cli: str) -> str:
    try:
        out = subprocess.check_output([cli, "--version"], text=True, timeout=15).strip()
        return out.splitlines()[-1].strip() if out else "unknown"
    except Exception:
        return "unknown"


def clean_env() -> dict[str, str]:
    return {k: v for k, v in os.environ.items() if k not in ENV_DROP}


def estimate_cost(uncached_input: int, cache_read: int, output: int, thinking: int) -> dict[str, float]:
    if not (uncached_input >= 0 and cache_read >= 0 and output >= 0 and 0 <= thinking <= output):
        raise ValueError(
            f"Inconsistent token accounting: in={uncached_input}, cache={cache_read}, out={output}, think={thinking}"
        )
    total_input = uncached_input + cache_read
    cached_usd = (uncached_input * RATE_INPUT + cache_read * RATE_CACHE_READ + output * RATE_OUTPUT) / 1e6
    uncached_usd = (total_input * RATE_INPUT + output * RATE_OUTPUT) / 1e6
    return {
        "api_estimate_usd": round(cached_usd, 8),
        "uncached_estimate_usd": round(uncached_usd, 8),
        "flex_estimate_usd": round(cached_usd * RATE_FLEX_MULT, 8),
        "flex_uncached_estimate_usd": round(uncached_usd * RATE_FLEX_MULT, 8),
    }


def parse_usage_text(text: str) -> dict:
    """Parse `agy -p /usage` text output into structured remaining percentages and reset timestamps."""
    info: dict[str, object] = {"raw": text.strip(), "ts": time.time()}
    for line in text.splitlines():
        m = re.search(r"Gemini Models\s+Weekly Limit Remaining\s+(\d+)%\s+(.*)$", line)
        if m:
            info["gemini_weekly_remaining_pct"] = int(m.group(1))
            info["gemini_weekly_resets_at"] = m.group(2).strip()
        m = re.search(r"Gemini Models\s+Five Hour Limit Remaining\s+(\d+)%\s+(.*)$", line)
        if m:
            info["gemini_5h_remaining_pct"] = int(m.group(1))
            info["gemini_5h_resets_at"] = m.group(2).strip()
    return info


class QuotaMonitor:
    """Shared thread-safe quota poller so workers don't spam `agy -p /usage`."""

    def __init__(self, cli: str, floor_pct: int = 5, interval_s: float = 90.0):
        self.cli = cli
        self.floor_pct = floor_pct
        self.interval_s = interval_s
        self._lock = threading.Lock()
        self._last_check = 0.0
        self.latest: dict = {}

    def check(self, force: bool = False) -> dict:
        with self._lock:
            now = time.monotonic()
            if not force and self.latest and (now - self._last_check) < self.interval_s:
                self._enforce(self.latest)
                return dict(self.latest)
            try:
                out = subprocess.check_output(
                    [self.cli, "-p", "/usage"],
                    env=clean_env(),
                    text=True,
                    stderr=subprocess.STDOUT,
                    timeout=30,
                )
                info = parse_usage_text(out)
                self.latest = info
                self._last_check = now
                try:
                    with (OUT / "quota_log.jsonl").open("a") as fh:
                        fh.write(json.dumps(info) + "\n")
                except Exception:
                    pass
            except Exception as exc:
                if self.latest:
                    return dict(self.latest)
                return {"error": str(exc)[:200], "ts": time.time()}
            self._enforce(self.latest)
            return dict(self.latest)

    def _enforce(self, info: dict):
        w = info.get("gemini_weekly_remaining_pct")
        h5 = info.get("gemini_5h_remaining_pct")
        if (isinstance(w, int) and w <= self.floor_pct) or (isinstance(h5, int) and h5 <= self.floor_pct):
            raise QuotaPause(
                f"Gemini quota at stop floor (<= {self.floor_pct}% remaining): "
                f"5h={h5}% (resets {info.get('gemini_5h_resets_at')}), "
                f"weekly={w}% (resets {info.get('gemini_weekly_resets_at')})"
            )


class AgyClient:
    """Multi-turn Antigravity CLI (`agy --input-format stream-json --output-format stream-json`) client."""

    model = MODEL_SLUG
    params: ClassVar[dict] = {
        "backend": "agy-cli",
        "model_slug": MODEL_SLUG,
        "effort": EFFORT,
        "agent": "medagentbench",
        "billing": "Antigravity subscription (no API billing; useG1Credits=false)",
        "cost_basis": "estimate at Google Gemini API / OpenRouter standard paid-tier rates",
        "price_per_mtok": {
            "input": RATE_INPUT,
            "cache_read": RATE_CACHE_READ,
            "output": RATE_OUTPUT,
            "source": PRICE_SOURCE,
        },
    }

    def __init__(self, cwd: str, cli: str, quota: QuotaMonitor | None = None, turn_timeout: float = 480.0):
        self.cwd = cwd
        self.cli = cli
        self.quota = quota
        self.turn_timeout = turn_timeout
        self.proc: subprocess.Popen | None = None
        self._q: queue.Queue = queue.Queue()
        self._err = None
        self.sent = 0
        self.conversation_id: str | None = None
        self.init_info: dict = {}
        self.usage: list[dict] = []
        self._cum_result_usage = {
            "input_tokens": 0,
            "output_tokens": 0,
            "thinking_tokens": 0,
            "cache_read_tokens": 0,
            "total_tokens": 0,
        }
        self._cum_duration_s = 0.0

    def start(self):
        agent_dir = Path(self.cwd) / ".agents/agents/medagentbench"
        agent_dir.mkdir(parents=True, exist_ok=True)
        (agent_dir / "agent.md").write_text(AGENT_MD)
        cmd = [
            self.cli,
            "--model",
            MODEL_SLUG,
            "--agent",
            "medagentbench",
            "--input-format",
            "stream-json",
            "--output-format",
            "stream-json",
            "--disable-slash-commands",
            "--settings",
            AGY_SETTINGS,
        ]
        self._err = tempfile.TemporaryFile(mode="w+")
        self.proc = subprocess.Popen(
            cmd,
            cwd=self.cwd,
            env=clean_env(),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=self._err,
            text=True,
            bufsize=1,
        )
        self._q = queue.Queue()

        def pump():
            try:
                assert self.proc and self.proc.stdout
                for line in self.proc.stdout:
                    self._q.put(line)
            finally:
                self._q.put(None)

        threading.Thread(target=pump, daemon=True).start()

    def _stderr_tail(self) -> str:
        try:
            if self._err:
                self._err.seek(0)
                return self._err.read()[-600:].strip()
        except Exception:
            pass
        return ""

    def close(self):
        p, self.proc = self.proc, None
        if p is not None:
            try:
                if p.stdin:
                    p.stdin.close()
                p.wait(timeout=10)
            except Exception:
                p.kill()
                try:
                    p.wait(timeout=5)
                except Exception:
                    pass
        if self._err is not None:
            try:
                self._err.close()
            except Exception:
                pass
            self._err = None

    def chat(self, history: list[dict]) -> tuple[str, dict]:
        if self.quota is not None:
            self.quota.check()
        if self.proc is None:
            self.start()
        users = [h["content"] for h in history if h["role"] == "user"]
        if history[-1]["role"] != "user" or len(users) != self.sent + 1:
            raise RuntimeError("History is out of step with agy stream-json session")

        assert self.proc and self.proc.stdin
        t0 = time.monotonic()
        self.proc.stdin.write(json.dumps({"event": "user", "message": {"content": users[-1]}}) + "\n")
        self.proc.stdin.flush()
        self.sent += 1

        deadline = t0 + self.turn_timeout
        agent_steps: list[dict] = []
        checkpoint_steps: list[dict] = []
        res_ev: dict | None = None

        while True:
            rem = deadline - time.monotonic()
            if rem <= 0:
                self.close()
                raise TimeoutError(f"agy turn timed out after {self.turn_timeout:.0f}s")
            try:
                line = self._q.get(timeout=min(1.0, rem))
            except queue.Empty:
                continue
            if line is None:
                tail = self._stderr_tail()
                self.close()
                low = tail.lower()
                if any(k in low for k in ("quota", "rate limit", "429", "exhausted", "limit reached", "resource_exhausted")):
                    raise QuotaPause(f"agy quota/rate limit: {tail[:240]}")
                raise RuntimeError(f"agy exited unexpectedly: {tail[:300]}")
            line = line.strip()
            if not line:
                continue
            try:
                ev = json.loads(line)
            except ValueError:
                continue

            etype = ev.get("event")
            if etype == "init":
                init = ev.get("init") or {}
                self.conversation_id = ev.get("conversation_id")
                self.init_info = {
                    "model": init.get("model"),
                    "agent": init.get("agent"),
                    "permission_mode": init.get("permission_mode"),
                }
                if init.get("model") != MODEL_SLUG:
                    raise RuntimeError(f"Unexpected agy model: {init.get('model')} != {MODEL_SLUG}")
                if init.get("agent") != "medagentbench":
                    raise RuntimeError(f"Unexpected agy agent: {init.get('agent')} != medagentbench")
            elif etype == "step_update":
                su = ev.get("step_update") or {}
                stype = su.get("step_type")
                if stype == "tool" or su.get("tool_name") or su.get("tool_info") or su.get("subagent_info"):
                    self.close()
                    raise RuntimeError(
                        f"Non-benchmark CLI tool invoked: type={stype} tool={su.get('tool_name')}"
                    )
                if su.get("state") == "DONE":
                    if stype == "agent_response":
                        agent_steps.append({
                            "step_index": su.get("step_index"),
                            "duration_seconds": su.get("duration_seconds"),
                            "usage": su.get("usage") or {},
                        })
                    elif stype == "checkpoint":
                        checkpoint_steps.append({
                            "step_index": su.get("step_index"),
                            "duration_seconds": su.get("duration_seconds"),
                            "usage": su.get("usage") or {},
                        })
            elif etype == "result":
                res_ev = ev.get("result") or {}
                break

        elapsed = time.monotonic() - t0
        if not res_ev:
            raise RuntimeError("Missing result event from agy")

        status = res_ev.get("status")
        if status != "SUCCESS":
            err_msg = str(res_ev.get("error") or status or "unknown error")
            low = err_msg.lower()
            if any(k in low for k in ("quota", "rate limit", "429", "exhausted", "limit reached", "resource_exhausted", "capacity")):
                raise QuotaPause(f"agy quota/rate limit: {err_msg[:240]}")
            raise RuntimeError(f"agy turn failed ({status}): {err_msg[:300]}")

        cum = res_ev.get("usage") or {}
        delta_result = {
            k: int(cum.get(k) or 0) - self._cum_result_usage[k]
            for k in self._cum_result_usage
        }
        for k in self._cum_result_usage:
            self._cum_result_usage[k] = int(cum.get(k) or 0)

        cum_dur = float(res_ev.get("duration_seconds") or 0.0)
        turn_server_s = round(max(0.0, cum_dur - self._cum_duration_s), 6)
        self._cum_duration_s = cum_dur

        # Prefer exact agent_response step usage (excludes internal checkpoint bookkeeping if any).
        if agent_steps and all(s.get("usage") for s in agent_steps):
            uncached_in = sum(int(s["usage"].get("input_tokens") or 0) for s in agent_steps)
            cache_read = sum(int(s["usage"].get("cache_read_tokens") or 0) for s in agent_steps)
            out_tok = sum(int(s["usage"].get("output_tokens") or 0) for s in agent_steps)
            think_tok = sum(int(s["usage"].get("thinking_tokens") or 0) for s in agent_steps)
            model_dur_s = round(sum(float(s.get("duration_seconds") or 0.0) for s in agent_steps), 6)
            usage_source = "agent_response_step"
        else:
            uncached_in = delta_result["input_tokens"]
            cache_read = delta_result["cache_read_tokens"]
            out_tok = delta_result["output_tokens"]
            think_tok = delta_result["thinking_tokens"]
            model_dur_s = turn_server_s
            usage_source = "result_delta"

        total_prompt = uncached_in + cache_read
        costs = estimate_cost(uncached_in, cache_read, out_tok, think_tok)
        usage_record = {
            "uncached_input_tokens": uncached_in,
            "cache_read_tokens": cache_read,
            "prompt_tokens": total_prompt,
            "output_tokens": out_tok,
            "thinking_tokens": think_tok,
            "visible_output_tokens": out_tok - think_tok,
        }
        meta = {
            "conversation_id": self.conversation_id or res_ev.get("conversation_id"),
            "usage": usage_record,
            "usage_source": usage_source,
            "result_delta_usage": delta_result,
            "checkpoint_steps": checkpoint_steps,
            "agent_response_count": len(agent_steps),
            "model_duration_s": model_dur_s,
            "agy_turn_s": turn_server_s,
            "latency_s": round(elapsed, 6),
            **costs,
            "quota_snapshot": (
                {k: v for k, v in self.quota.latest.items() if k != "raw"}
                if self.quota and self.quota.latest
                else {}
            ),
        }
        self.usage.append(meta)
        output = str(res_ev.get("response") or "")
        return output, {
            "prompt_tokens": total_prompt,
            "completion_tokens": out_tok,
            "reasoning_tokens": think_tok,
            "cost_usd": round(costs["api_estimate_usd"], 6),
            "latency_s": elapsed,
            "meta": meta,
        }


def atomic(path: Path, data: dict):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, default=str) + "\n")
    tmp.replace(path)


def read_fhir(url: str) -> dict:
    base, target = urlsplit(FHIR_API_BASE), urlsplit(url)
    if (target.scheme, target.netloc) != (base.scheme, base.netloc) or not target.path.startswith(base.path):
        return {"error": "Unknown benchmark FHIR endpoint"}
    response = requests.get(url, timeout=30, allow_redirects=False)
    if response.status_code >= 500:
        raise RuntimeError("Local FHIR service unavailable")
    if response.is_redirect:
        return {"error": "Invalid FHIR endpoint"}
    try:
        response.raise_for_status()
    except requests.HTTPError as exc:
        return {"error": str(exc)}
    return {
        "status_code": response.status_code,
        "data": response.json()
        if response.headers.get("Content-Type") == "application/json"
        else response.text,
    }


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_method(cli: str, splits: list[str], workers: int, quota_floor: int):
    method_path = OUT / "method.json"
    if method_path.exists():
        return
    try:
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    except Exception:
        head = "unknown"
    tracked = [
        "ucla/tasks/combined_340.json",
        "ucla/graders/refsol_ucla.py",
        "ucla/refsol_loader.py",
        "ucla/agent_loop.py",
        "benchmark/src/server/tasks/medagentbench/refsol.py",
        "benchmark/src/server/tasks/medagentbench/__init__.py",
    ]
    method = {
        "model": MODEL,
        "model_slug": MODEL_SLUG,
        "requested_effort": EFFORT,
        "backend": "Antigravity CLI (agy stream-json) using Google AI / Antigravity subscription",
        "cli": f"agy {agy_version(cli)}",
        "agent": "medagentbench (tools: [], toolPermission: strict, all tool namespaces denied)",
        "target_splits": splits,
        "parallel_cases": workers,
        "maximum_rounds": 8,
        "repetitions": 3,
        "quota_floor_pct": quota_floor,
        "git_head_at_launch": head,
        "launched_at_utc": datetime.now(UTC).isoformat(),
        "input_sha256": {p: sha256_file(ROOT / p) for p in tracked if (ROOT / p).exists()},
        "api_price_source": PRICE_SOURCE,
        "api_rates_usd_per_mtok": {
            "input": RATE_INPUT,
            "cache_read": RATE_CACHE_READ,
            "output_and_thinking": RATE_OUTPUT,
            "flex_multiplier": RATE_FLEX_MULT,
        },
        "rates_checked": "2026-11-29",
        "api_calls_billed_for_this_experiment": 0,
        "base_instructions": BASE_INSTRUCTIONS,
    }
    atomic(method_path, method)


def execute(case: dict, rep: int, cli: str, quota: QuotaMonitor) -> dict:
    start = time.time()
    with tempfile.TemporaryDirectory(prefix="mab-agy-") as cwd:
        client = AgyClient(cwd, cli=cli, quota=quota)
        try:
            client.start()
            tr = run_case(case, client, rep, read_fhir=read_fhir)
            if tr.status in {"task_error", "model_error"}:
                err_txt = (tr.steps[-1].model_error if tr.steps else tr.status) or tr.status
                low = err_txt.lower()
                if any(k in low for k in ("quota", "rate limit", "429", "exhausted", "limit reached", "stop floor")):
                    raise QuotaPause(err_txt)
                raise RuntimeError(err_txt)
            scored = grade(
                case,
                results_from_history(tr.history, tr.result, tr.status),
                FHIR_API_BASE,
            )
            if "grader exception:" in scored["grader_log"]:
                raise RuntimeError(f"Reference grader unavailable: {scored['grader_log'][:200]}")
            totals = tr.totals()
            totals["reasoning_tokens"] = sum(s.reasoning_tokens for s in tr.steps)
            totals["uncached_input_tokens"] = sum(
                (s.meta or {}).get("usage", {}).get("uncached_input_tokens", 0) for s in tr.steps
            )
            totals["cache_read_tokens"] = sum(
                (s.meta or {}).get("usage", {}).get("cache_read_tokens", 0) for s in tr.steps
            )
            totals["uncached_cost_usd"] = round(
                sum((s.meta or {}).get("uncached_estimate_usd", 0.0) for s in tr.steps), 6
            )
            totals["flex_cost_usd"] = round(
                sum((s.meta or {}).get("flex_estimate_usd", 0.0) for s in tr.steps), 6
            )
            record = dict(
                asdict(tr),
                **scored,
                totals=totals,
                split=case.get("split", "original"),
                finished_at=time.time(),
                end_to_end_s=round(time.time() - start, 4),
                model_key=MODEL_KEY,
            )
            atomic(OUT / "runs" / f"{case['id']}.{rep}.json", record)
            return record
        except Exception as err:
            if client.usage or not isinstance(err, QuotaPause):
                atomic(
                    OUT / "attempts" / f"{case['id']}.{rep}.{time.time_ns()}.json",
                    {
                        "task_id": case["id"],
                        "run": rep,
                        "split": case.get("split", "original"),
                        "error": str(err)[:600],
                        "quota_pause": isinstance(err, QuotaPause),
                        "turns": client.usage,
                        "wall_s": round(time.time() - start, 4),
                        "recorded_at": time.time(),
                    },
                )
            raise
        finally:
            client.close()


def build_jobs(cases: list[dict], splits: list[str], reps: list[int]) -> list[tuple[dict, int]]:
    # Interleave across task families within each split, then across splits, so partial
    # snapshots cover every lookup and action family early (accurate live accuracy & cost projections).
    def spread_by_type(split_cases: list[dict]) -> list[dict]:
        by_type: dict[str, list[dict]] = {}
        for c in split_cases:
            by_type.setdefault(c.get("base_type") or c["id"].split("_")[0], []).append(c)
        return [c for row in zip_longest(*by_type.values()) for c in row if c is not None]

    groups = [spread_by_type([c for c in cases if c.get("split", "original") == s]) for s in splits]
    ordered = [c for row in zip_longest(*groups) for c in row if c is not None]
    return [(c, r) for r in reps for c in ordered]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--splits", nargs="+", default=["novel", "original"],
                    choices=["novel", "original", "new_patient", "reworded"],
                    help="Task splits to run (default: novel + original = 1,095 runs)")
    ap.add_argument("--all-splits", action="store_true", help="Run all 4 splits (425 × 3 = 1,275 runs)")
    ap.add_argument("--reps", nargs="+", type=int, default=[1, 2, 3], help="Repetition numbers (default: 1 2 3)")
    ap.add_argument("--pilot", action="store_true", help="Run 2 pilot cases (1 Step 3 + 1 Original, rep 1) and exit")
    ap.add_argument("--max-cases", type=int, default=None, help="Stop after saving N new cases in this invocation")
    ap.add_argument("--workers", type=int, default=6, help="Concurrent agy workers (default: 6)")
    ap.add_argument("--quota-floor", type=int, default=5,
                    help="Pause if Gemini 5h or weekly remaining quota drops to <= this %% (default: 5)")
    ap.add_argument("--wait-on-quota", action="store_true",
                    help="Sleep and resume automatically when quota pauses instead of exiting")
    ap.add_argument("--retry-sleep", type=int, default=300, help="Seconds to sleep on quota/transient pause")
    args = ap.parse_args()

    os.umask(0o077)
    for folder in ("runs", "attempts"):
        (OUT / folder).mkdir(parents=True, exist_ok=True)
    lock_fh = (OUT / "lock").open("a")
    try:
        fcntl.flock(lock_fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit(f"Another neon_agy.py process holds {OUT / 'lock'}")

    cli = find_agy()
    refsol()
    ucla_graders()  # pre-load graders once before spawning worker threads

    cases = json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())
    assert len({c["id"] for c in cases}) == len(cases) == 425

    splits = ["novel", "new_patient", "reworded", "original"] if args.all_splits else args.splits
    write_method(cli, splits, args.workers, args.quota_floor)
    quota = QuotaMonitor(cli, floor_pct=args.quota_floor)
    try:
        q0 = quota.check(force=True)
    except QuotaPause as qe:
        q0 = quota.latest
        print(f"[neon-xhigh] startup quota at stop floor: {qe}", flush=True)
        if not args.wait_on_quota:
            return
    print(
        f"[neon-xhigh] cli={agy_version(cli)} splits={splits} workers={args.workers} "
        f"quota_5h={q0.get('gemini_5h_remaining_pct')}% quota_wk={q0.get('gemini_weekly_remaining_pct')}%",
        flush=True,
    )

    if args.pilot:
        pilot_ids = ["task14_v01", "task1_1"]
        jobs = [(next(c for c in cases if c["id"] == tid), 1) for tid in pilot_ids]
    else:
        jobs = build_jobs(cases, splits, args.reps)

    saved_this_run = 0
    ok_this_run = 0
    cost_this_run = 0.0

    while True:
        all_pending = [
            (c, r) for c, r in jobs if not (OUT / "runs" / f"{c['id']}.{r}.json").is_file()
        ]
        if not all_pending:
            print(f"[neon-xhigh] ALL DONE: {len(jobs)}/{len(jobs)} saved.", flush=True)
            return
        already_saved = len(jobs) - len(all_pending)
        pending = all_pending
        if args.max_cases is not None:
            remaining_budget = args.max_cases - saved_this_run
            if remaining_budget <= 0:
                print(f"[neon-xhigh] reached --max-cases={args.max_cases}; exiting cleanly.", flush=True)
                return
            pending = all_pending[:remaining_budget]

        try:
            quota.check(force=True)
        except QuotaPause as qe:
            print(f"[neon-xhigh] QUOTA WAIT ({already_saved}/{len(jobs)} saved): {qe}", flush=True)
            if not args.wait_on_quota:
                return
            time.sleep(args.retry_sleep)
            continue

        print(
            f"[neon-xhigh] {len(pending)} queued ({len(all_pending)} remaining / {len(jobs)} total, "
            f"{already_saved} already saved)",
            flush=True,
        )

        stop_event = threading.Event()
        quota_hit = threading.Event()
        pending_iter = iter(pending)
        iter_lock = threading.Lock()
        consecutive_errors = 0
        err_lock = threading.Lock()

        def next_job():
            with iter_lock:
                if stop_event.is_set():
                    return None
                return next(pending_iter, None)

        def worker():
            nonlocal saved_this_run, ok_this_run, cost_this_run, consecutive_errors
            while not stop_event.is_set():
                job = next_job()
                if job is None:
                    return
                case, rep = job
                try:
                    rec = execute(case, rep, cli, quota)
                except QuotaPause as qe:
                    print(f"[neon-xhigh] QUOTA PAUSE on {case['id']} r{rep}: {qe}", flush=True)
                    quota_hit.set()
                    stop_event.set()
                    return
                except Exception as exc:  # noqa: BLE001
                    with err_lock:
                        consecutive_errors += 1
                        ce = consecutive_errors
                    print(f"[neon-xhigh] DEFERRED {case['id']} r{rep}: {str(exc)[:220]}", flush=True)
                    if args.pilot or ce >= max(6, args.workers * 2):
                        stop_event.set()
                        return
                else:
                    with err_lock:
                        consecutive_errors = 0
                        saved_this_run += 1
                        ok_this_run += int(rec["correct"])
                        cost_this_run += rec["totals"]["cost_usd"]
                        n, ok, cc = saved_this_run, ok_this_run, cost_this_run
                    tot = rec["totals"]
                    qinfo = quota.latest
                    qstr = (
                        f" q5h={qinfo.get('gemini_5h_remaining_pct')}% qw={qinfo.get('gemini_weekly_remaining_pct')}%"
                        if qinfo.get("gemini_5h_remaining_pct") is not None
                        else ""
                    )
                    print(
                        f"[neon-xhigh] {case['id']:<12} r{rep} {rec['split']:<8} "
                        f"{'✓' if rec['correct'] else '✗'} {rec['status']:<18} "
                        f"steps={tot['n_steps']} in={tot['prompt_tokens']} (cache={tot['cache_read_tokens']}) "
                        f"out={tot['completion_tokens']} (think={tot['reasoning_tokens']}) "
                        f"est=${tot['cost_usd']:.4f} wall={rec['wall_s']:.1f}s "
                        f"[{ok}/{n} {ok/n:.1%} tot=${cc:.2f}{qstr}]",
                        flush=True,
                    )

        with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
            futs = [pool.submit(worker) for _ in range(args.workers)]
            for f in futs:
                f.result()

        if args.pilot:
            if quota_hit.is_set() or saved_this_run < len(pending):
                raise SystemExit(1)
            return

        if args.max_cases is not None and saved_this_run >= args.max_cases:
            print(f"[neon-xhigh] reached --max-cases={args.max_cases}; exiting cleanly.", flush=True)
            return

        if quota_hit.is_set():
            if not args.wait_on_quota:
                print("[neon-xhigh] Quota floor hit; exiting cleanly (rerun or pass --wait-on-quota to auto-resume).", flush=True)
                return
            print(f"[neon-xhigh] Sleeping {args.retry_sleep}s before checking quota again…", flush=True)
            time.sleep(args.retry_sleep)
            continue

        # Transient error burst or completed pass with deferred retries
        remaining = [
            (c, r) for c, r in jobs if not (OUT / "runs" / f"{c['id']}.{r}.json").is_file()
        ]
        if not remaining:
            print(f"[neon-xhigh] ALL DONE: {len(jobs)}/{len(jobs)} saved.", flush=True)
            return
        print(f"[neon-xhigh] {len(remaining)} still pending after errors; sleeping 60s before retry…", flush=True)
        time.sleep(60)


if __name__ == "__main__":
    main()
