"""Three independent Astra-medium repetitions of the frozen 425-task benchmark on Codex."""

import argparse
import concurrent.futures
import fcntl
import json
import os
import queue
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import tomllib
from dataclasses import asdict
from pathlib import Path
from typing import ClassVar
from urllib.parse import urlsplit

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from ucla.agent_loop import FHIR_API_BASE, run_case
from ucla.refsol_loader import grade, results_from_history

MODEL = "gpt-6.2-astra"
EFFORT = "medium"
OUT = ROOT / "outputs/raw/astra-medium"
PRICES = {"gpt-6.2-astra": (8, 0.4, 10, 40), "gpt-6.2-sol": (2, 0.1, 2.5, 10)}
BASE_INSTRUCTIONS = "Follow the benchmark instructions. Return only the requested action as text."


# OpenAI Standard API prices checked Nov 29, 2026, USD per million tokens.
def estimate(usage, model=None):
    inp, out = usage["inputTokens"], usage["outputTokens"]
    cached, write = usage["cachedInputTokens"], usage.get("cacheWriteInputTokens") or 0
    if not (0 <= cached + write <= inp and 0 <= usage["reasoningOutputTokens"] <= out):
        raise ValueError("Inconsistent token accounting")
    ir, cr, wr, ore = PRICES[model or MODEL]
    if inp > 272000:
        ir, cr, wr, ore = 2 * ir, 2 * cr, 2 * wr, 1.5 * ore
    return ((inp - cached - write) * ir + cached * cr + write * wr + out * ore) / 1e6, (
        inp * ir + out * ore
    ) / 1e6


class Client:
    model = MODEL
    params: ClassVar[dict] = {
        "backend": "codex-app-server",
        "billing": "ChatGPT subscription",
        "effort": EFFORT,
    }

    def __init__(self, cwd, *, model=None, base_instructions=BASE_INSTRUCTIONS):
        self.model = model or type(self).model
        self.base_instructions = base_instructions
        cli = shutil.which("codex")
        args = [cli, "app-server", "--stdio"]
        for feature in [
            "shell_tool",
            "apps",
            "plugins",
            "memories",
            "hooks",
            "multi_agent",
        ]:
            args.extend(["--disable", feature])
        cfg = Path.home() / ".codex/config.toml"
        for name in (
            tomllib.loads(cfg.read_text()).get("mcp_servers", {})
            if cfg.exists()
            else []
        ):
            args.extend(["-c", f"mcp_servers.{name}.enabled=false"])
        args.extend(["-c", 'web_search="disabled"', "-c", "project_doc_max_bytes=0"])
        env = {
            k: v
            for k, v in os.environ.items()
            if k not in {"OPENAI_API_KEY", "OPENROUTER_API_KEY", "CODEX_API_KEY"}
        }
        self.p = subprocess.Popen(
            args,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            cwd=cwd,
            env=env,
            text=True,
            bufsize=1,
        )
        self.q = queue.Queue()

        def read():
            try:
                for line in self.p.stdout:
                    self.q.put(json.loads(line))
            finally:
                self.q.put(None)

        threading.Thread(target=read, daemon=True).start()
        self.seq = 0
        self.cwd = cwd
        self.usage = []
        self.last_quota_check = None
        self.thread = None

    def receive(self, deadline):
        try:
            event = self.q.get(timeout=max(0.01, deadline - time.monotonic()))
        except queue.Empty:
            raise TimeoutError("Codex response timed out") from None
        if event is None:
            raise RuntimeError("Codex exited")
        if "id" in event and "method" in event:
            raise RuntimeError("Unexpected server tool or approval request")
        if event.get("method") == "model/rerouted":
            raise RuntimeError("Model rerouted")
        return event

    def rpc(self, method, params):
        self.seq += 1
        self.p.stdin.write(
            json.dumps({"id": self.seq, "method": method, "params": params}) + "\n"
        )
        self.p.stdin.flush()
        deadline = time.monotonic() + 60
        while True:
            e = self.receive(deadline)
            if e.get("id") == self.seq:
                if "error" in e:
                    raise RuntimeError(
                        f"{method}: {e['error'].get('message', 'RPC error')}"
                    )
                return e["result"]

    def start(self):
        self.rpc(
            "initialize",
            {
                "clientInfo": {"name": "medagentbench", "version": "1"},
                "capabilities": {"experimentalApi": True},
            },
        )
        account = self.rpc("account/read", {})["account"]
        if account["type"] != "chatgpt":
            raise RuntimeError("Subscription sign-in required")
        self.p.stdin.write('{"method":"initialized"}\n')
        self.p.stdin.flush()
        self.check_limits()
        r = self.rpc(
            "thread/start",
            {
                "model": self.model,
                "modelProvider": "openai",
                "allowProviderModelFallback": False,
                "config": {"model_reasoning_effort": EFFORT},
                "sandbox": "read-only",
                "approvalPolicy": "never",
                "ephemeral": True,
                "cwd": self.cwd,
                "environments": [],
                "selectedCapabilityRoots": [],
                "dynamicTools": [],
                "baseInstructions": self.base_instructions,
                "developerInstructions": "",
            },
        )
        if (r["model"], r["modelProvider"], r["reasoningEffort"]) != (
            self.model,
            "openai",
            EFFORT,
        ):
            raise RuntimeError("Requested model or reasoning setting unavailable")
        self.thread = r["thread"]["id"]

    def check_limits(self):
        if (
            self.last_quota_check is not None
            and time.monotonic() - self.last_quota_check < 30
        ):
            return
        try:
            data = self.rpc("account/rateLimits/read", {})
        except RuntimeError as exc:
            if "failed to fetch codex rate limits" not in str(exc):
                raise
            time.sleep(2)
            data = self.rpc("account/rateLimits/read", {})
        windows = [
            w for key in ("primary", "secondary") if (w := data["rateLimits"].get(key))
        ]
        if (
            not windows
            or data.get("ordinaryUsageAllowed") is False
            or any(w["usedPercent"] >= 95 for w in windows)
        ):
            raise RuntimeError("Subscription quota pause")
        self.last_quota_check = time.monotonic()

    def chat(self, history):
        self.check_limits()
        req = {
            "threadId": self.thread,
            "model": self.model,
            "effort": EFFORT,
            "input": [{"type": "text", "text": history[-1]["content"]}],
        }
        start = time.monotonic()
        turn = self.rpc("turn/start", req)["turn"]["id"]
        deadline = start + 450
        output = None
        usage = None
        while True:
            e = self.receive(deadline)
            p = e.get("params", {})
            if p.get("threadId") != self.thread or p.get("turnId", turn) != turn:
                continue
            method = e.get("method")
            if method == "thread/tokenUsage/updated":
                usage = p["tokenUsage"]["last"]
            if method in ("item/started", "item/completed"):
                item = p["item"]
                if item["type"] not in {"userMessage", "reasoning", "agentMessage"}:
                    raise RuntimeError("Non-benchmark item: " + item["type"])
                if item["type"] == "agentMessage" and method == "item/completed":
                    output = item["text"]
            if method == "turn/completed":
                t = p["turn"]
                if t["status"] != "completed":
                    raise RuntimeError(str(t.get("error") or t["status"])[:240])
                if usage is None or output is None:
                    raise RuntimeError("Missing usage or text")
                break
        cached, uncached = estimate(usage, self.model)
        elapsed = time.monotonic() - start
        meta = {
            "usage": usage,
            "api_estimate_usd": cached,
            "uncached_estimate_usd": uncached,
            "codex_turn_ms": t.get("durationMs"),
            "latency_s": elapsed,
        }
        self.usage.append(meta)
        return output, {
            "prompt_tokens": usage["inputTokens"],
            "completion_tokens": usage["outputTokens"],
            "reasoning_tokens": usage["reasoningOutputTokens"],
            "latency_s": elapsed,
            "meta": meta,
        }

    def close(self):
        self.p.terminate()
        try:
            self.p.wait(timeout=3)
        except subprocess.TimeoutExpired:
            self.p.kill()
            self.p.wait()


def atomic(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data) + "\n")
    tmp.replace(path)


def read_fhir(url):
    base, target = urlsplit(FHIR_API_BASE), urlsplit(url)
    if (target.scheme, target.netloc) != (
        base.scheme,
        base.netloc,
    ) or not target.path.startswith(base.path):
        return {"error": "Unknown benchmark FHIR endpoint"}
    try:
        response = requests.get(url, timeout=120, allow_redirects=False)
    except (
        requests.exceptions.InvalidURL,
        requests.exceptions.InvalidSchema,
        requests.exceptions.MissingSchema,
    ):
        return {"error": "Invalid FHIR URL"}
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


def score_case(case, rep, client, start, *, keep_grader_exceptions=False):
    client.start()
    tr = run_case(case, client, rep, read_fhir=read_fhir)
    if tr.status in {"task_error", "model_error"}:
        raise RuntimeError(
            (tr.steps[-1].model_error if tr.steps else tr.status)
            or (
                tr.history[-1]["content"]
                if tr.status == "task_error"
                else tr.status
            )
        )
    scored = grade(
        case,
        results_from_history(tr.history, tr.result, tr.status),
        FHIR_API_BASE,
    )
    if "grader exception:" in scored["grader_log"].lower() and not keep_grader_exceptions:
        raise RuntimeError("Reference grader unavailable")
    return dict(
        asdict(tr),
        **scored,
        totals=tr.totals(),
        split=case.get("split", "original"),
        finished_at=time.time(),
        end_to_end_s=time.time() - start,
        model_key=f"{client.model}-{EFFORT}-codex",
    )


def execute(case, rep):
    start = time.time()
    with tempfile.TemporaryDirectory() as cwd:
        client = Client(cwd)
        try:
            record = score_case(case, rep, client, start)
            atomic(OUT / "runs" / f"{case['id']}.{rep}.json", record)
        except Exception as err:
            atomic(
                OUT / "attempts" / f"{case['id']}.{rep}.{time.time_ns()}.json",
                {
                    "task_id": case["id"],
                    "run": rep,
                    "error": str(err),
                    "turns": client.usage,
                    "wall_s": time.time() - start,
                },
            )
            raise
        finally:
            client.close()


def main():
    global MODEL, OUT
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pilot", action="store_true")
    ap.add_argument("--model", choices=PRICES, default=MODEL)
    ap.add_argument("--workers", type=int, default=6)
    args = ap.parse_args()
    MODEL = args.model
    Client.model = MODEL
    OUT = ROOT / "outputs/raw" / f"{MODEL.rsplit('-', 1)[-1]}-{EFFORT}"
    os.umask(0o077)
    for folder in ["runs", "attempts"]:
        (OUT / folder).mkdir(parents=True, exist_ok=True)
    lock = (OUT / "lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    cases = json.loads((ROOT / "ucla/tasks/combined_340.json").read_text())
    assert len({c["id"] for c in cases}) == len(cases) == 425
    # Interleave study splits so partial progress is visible in each cohort.
    from itertools import zip_longest

    groups = [
        [c for c in cases if c.get("split", "original") == s]
        for s in ["novel", "new_patient", "reworded", "original"]
    ]
    ordered = [c for row in zip_longest(*groups) for c in row if c]
    jobs = [(c, r) for r in range(1, 4) for c in ordered]
    if args.pilot:
        jobs = [(next(c for c in cases if c["id"] == "task7_u24"), 1)]
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        while True:
            pending = [
                (c, r)
                for c, r in jobs
                if not (OUT / "runs" / f"{c['id']}.{r}.json").is_file()
            ]
            if not pending:
                return
            failed = False
            for offset in range(0, len(pending), args.workers):
                batch = pending[offset : offset + args.workers]
                futures = [pool.submit(execute, c, r) for c, r in batch]
                for (case, rep), f in zip(batch, futures):
                    try:
                        f.result()
                    except Exception as e:  # noqa: BLE001 - record individual failures and resume the batch
                        print(case["id"], rep, "deferred", str(e)[:200], flush=True)
                        failed = True
                    else:
                        print(case["id"], rep, "saved", flush=True)
                if failed:
                    break
            if failed:
                if args.pilot:
                    raise SystemExit(1)
                time.sleep(300)


if __name__ == "__main__":
    main()
