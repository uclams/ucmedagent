"""Faithful port of upstream MedAgentBench.start_sample (src/server/tasks/medagentbench/__init__.py).

Same prompt (extracted verbatim from the upstream file at import time), same function list, same
parsing of GET/POST/FINISH, same injected user messages, same max_round. Differences, by design:
  * the model is called through OpenRouter's OpenAI-compatible API instead of AgentBench's client, or through the
    Claude Code CLI on a Claude subscription (ClaudeCodeClient);
  * every step is recorded with the exact FHIR URL, the response, tokens, cost and latency.
"""
from __future__ import annotations

import json
import os
import queue
import re
import subprocess
import tempfile
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path

from openai import OpenAI

from .refsol_loader import ROOT, UPSTREAM_TASK_DIR, upstream_utils

def _load_dotenv():
    for env in (ROOT / ".env.local", ROOT / ".env"):
        if env.exists():
            for line in env.read_text().splitlines():
                if "=" in line and not line.lstrip().startswith("#"):
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    if not os.environ.get("OPENROUTER_API_KEY"):
        for alias in ("openrouter_key", "OPENROUTER_KEY", "openrouter_api_key"):
            if os.environ.get(alias):
                os.environ["OPENROUTER_API_KEY"] = os.environ[alias]
                break


_load_dotenv()
FHIR_API_BASE = os.environ.get("FHIR_API_BASE", "http://localhost:8080/fhir/")
MAX_ROUND = 8  # configs/tasks/medagentbench.yaml
FUNCS = json.loads((ROOT / "benchmark/data/medagentbench/funcs_v1.json").read_text())


def _extract_upstream_prompt() -> str:
    src = (UPSTREAM_TASK_DIR / "__init__.py").read_text()
    m = re.search(r'MedAgentBench_prompt = """(.*?)"""', src, re.S)
    if not m:
        raise RuntimeError("Could not find MedAgentBench_prompt in upstream __init__.py")
    return m.group(1)


PROMPT_TEMPLATE = _extract_upstream_prompt()
_UPSTREAM_GET = upstream_utils().send_get_request  # resolved once, single-threaded, at import
# Where GETs really go when the FHIR server can't sit at FHIR_API_BASE (on the rad server port 8080 belongs to another
# program). Prompts, stored URLs and grading keep FHIR_API_BASE, so the records match runs made elsewhere.
FHIR_FETCH_BASE = os.environ.get("FHIR_FETCH_BASE", "").strip()


def fetch_url(url: str) -> str:
    if FHIR_FETCH_BASE:
        for base in {FHIR_API_BASE, FHIR_API_BASE.replace("://localhost:", "://127.0.0.1:")}:
            if url.startswith(base):
                return FHIR_FETCH_BASE + url[len(base):]
    return url


def _SEND_GET(url, *args, **kwargs):
    res = _UPSTREAM_GET(fetch_url(url), *args, **kwargs)
    if FHIR_FETCH_BASE:  # links, fullUrls and HTTP error messages name the server's real address
        for k in ("data", "error"):
            if isinstance(res.get(k), str):
                res[k] = res[k].replace(FHIR_FETCH_BASE.rstrip("/"), FHIR_API_BASE.rstrip("/"))
    return res


def build_prompt(case: dict, api_base: str = FHIR_API_BASE) -> str:
    return PROMPT_TEMPLATE.format(
        api_base=api_base, functions=json.dumps(FUNCS), context=case["context"], question=case["instruction"]
    )


@dataclass
class Step:
    round: int
    model_output: str
    action: str  # GET | POST | FINISH | INVALID
    url: str | None = None
    payload: dict | None = None
    payload_error: str | None = None
    env_response: str | None = None  # text injected back to the model
    fhir_ok: bool | None = None
    prompt_tokens: int = 0
    completion_tokens: int = 0
    reasoning_tokens: int = 0
    cost_usd: float = 0.0
    latency_s: float = 0.0
    model_error: str | None = None
    meta: dict | None = None  # backend details (Claude Code: API time, cache tokens, its own cost figure, plan use)


@dataclass
class Trajectory:
    task_id: str
    model: str
    run: int
    status: str = "running"  # completed | agent_invalid_action | task_limit_reached | task_error | model_error
    result: str | None = None  # raw text inside FINISH(...)
    history: list[dict] = field(default_factory=list)  # upstream-style [{role: user|agent, content}]
    steps: list[Step] = field(default_factory=list)
    started_at: float = 0.0
    wall_s: float = 0.0
    model_params: dict = field(default_factory=dict)

    def totals(self) -> dict:
        return {
            "prompt_tokens": sum(s.prompt_tokens for s in self.steps),
            "completion_tokens": sum(s.completion_tokens for s in self.steps),
            "cost_usd": round(sum(s.cost_usd for s in self.steps), 6),
            "n_steps": len(self.steps),
        }


class ContextLimit(RuntimeError):
    """Upstream AGENT_CONTEXT_LIMIT equivalent."""


RECORD_ONLY = ("backend", "base_url", "billing", "cost_basis", "price_per_mtok")  # kept in model_params, never sent


class ModelClient:
    """OpenAI-compatible chat client: OpenRouter by default, or a local server (llama.cpp's llama-server) via base_url.

    `params` are passed through (temperature, max_tokens, reasoning ...). A local server is not billed; with
    price_per_mtok, cost_usd is an estimate at that API rate, and llama-server's timings are kept in the step's meta.
    """

    def __init__(self, model: str, params: dict | None = None, base_url: str | None = None,
                 price_per_mtok: dict | None = None):
        self.local = bool(base_url)
        if self.local:
            self.client = OpenAI(base_url=base_url, api_key=os.environ.get("LOCAL_LLM_API_KEY", "local"), timeout=1800)
        else:
            key = os.environ.get("OPENROUTER_API_KEY")
            if not key:
                raise RuntimeError("OPENROUTER_API_KEY is not set")
            self.client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=key, timeout=180)
        self.model = model
        self.price = price_per_mtok
        self.params = dict(params or {})
        if self.local:
            self.params.update(backend="local", base_url=base_url, billing="none (local GPU)")
            if price_per_mtok:
                self.params.update(cost_basis="estimate at the average OpenRouter rate", price_per_mtok=dict(price_per_mtok))

    def chat(self, history: list[dict]) -> tuple[str, dict]:
        messages = [{"role": "assistant" if h["role"] == "agent" else "user", "content": h["content"]} for h in history]
        extra = {} if self.local else {"usage": {"include": True}}
        for k in ("reasoning", "provider"):
            if k in self.params:
                extra[k] = self.params[k]
        kwargs = {k: v for k, v in self.params.items() if k not in ("reasoning", "provider", *RECORD_ONLY)}
        last_err = None
        attempts = 9 if self.model.endswith(":free") else 6
        for attempt in range(attempts):
            try:
                t0 = time.time()
                resp = self.client.chat.completions.create(model=self.model, messages=messages, extra_body=extra, **kwargs)
                dt = time.time() - t0
                if not resp.choices:
                    raise RuntimeError(f"empty choices: {resp}")
                text = resp.choices[0].message.content or ""  # text parts only (pilot fix for thinking blocks)
                u = resp.usage
                usage = {
                    "prompt_tokens": getattr(u, "prompt_tokens", 0) or 0,
                    "completion_tokens": getattr(u, "completion_tokens", 0) or 0,
                    "reasoning_tokens": getattr(getattr(u, "completion_tokens_details", None), "reasoning_tokens", 0) or 0,
                    "cost_usd": float(getattr(u, "cost", 0) or (u.model_extra or {}).get("cost", 0) or 0) if u else 0.0,
                    "latency_s": dt,
                }
                if self.local:
                    if self.price:
                        usage["cost_usd"] = round((usage["prompt_tokens"] * self.price["input"]
                                                   + usage["completion_tokens"] * self.price["output"]) / 1e6, 8)
                    t = (resp.model_extra or {}).get("timings") or {}
                    usage["meta"] = {k: t[k] for k in ("prompt_n", "prompt_ms", "predicted_n", "predicted_ms", "cache_n") if k in t}
                return text, usage
            except Exception as e:  # retry transient errors (429/5xx/timeouts); context overflow is terminal
                msg = str(e).lower()
                if any(k in msg for k in ("context length", "context_length", "maximum context", "too many tokens", "prompt is too long",
                                          "exceeds the available context", "exceed_context_size", "context size")):
                    raise ContextLimit(str(e)) from e
                if "error code: 401" in msg or "error code: 402" in msg or "error code: 403" in msg:
                    raise
                last_err = e
                time.sleep(min(120, 5 * 2 ** attempt))
        raise RuntimeError(f"model call failed after retries: {last_err!r}")


CC_CWD = ROOT / "outputs" / "cc_cwd"  # an empty folder, so no project CLAUDE.md, .mcp.json or settings apply
# Variables that would send Claude Code to paid API billing, a proxy or another provider instead of the subscription.
CC_ENV_DROP = ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK",
               "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY", "OPENROUTER_API_KEY", "openrouter_key")
CC_ENV_SET = {"ENABLE_CLAUDEAI_MCP_SERVERS": "false", "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1",
              "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1"}
PLAN_STOP = threading.Event()  # set once the subscription's usage window is used up (or reaches the stop level)


class PlanLimit(RuntimeError):
    """The Claude subscription refused the request: a usage window is used up."""


class ClaudeCodeClient:
    """The Claude Code CLI (`claude -p`, stream-json in and out) as the model, signed in with a Claude subscription.

    One CLI process per conversation; each round sends only the newest user message and the CLI keeps the
    conversation. The CLI runs with no tools, MCP servers, CLAUDE.md, memory, skills or commands, and an empty
    system prompt (upstream sends none). Claude Code still adds a fixed context of about 620 tokens to every request,
    temperature cannot be set, and adaptive thinking cannot be turned off on current models; `effort` is pinned.

    Cost: a subscription is not billed per token. `cost_usd` is an estimate at API list prices (`price_per_mtok`),
    charging every input token at the uncached rate the way OpenRouter billed the API runs. Claude Code's own
    list-price figure, which applies its prompt caching, is kept in the step's meta as `cc_cost_usd`.
    """

    def __init__(self, model: str, params: dict | None = None, price_per_mtok: dict | None = None,
                 cli: str = "claude", turn_timeout: float = 600.0, plan_stop_at: float = 0.9):
        if not price_per_mtok:
            raise ValueError("price_per_mtok (API list price per million tokens) is required for the cost estimate")
        self.model = model
        self.price = price_per_mtok
        self.cli, self.turn_timeout, self.plan_stop_at = cli, turn_timeout, plan_stop_at
        self.params = {**(params or {}), "backend": "claude-code", "billing": "subscription",
                       "cost_basis": "estimate at API list price, input uncached", "price_per_mtok": dict(price_per_mtok)}
        self.proc = None
        self.sent = 0
        self.plan: dict = {}

    # -- process --------------------------------------------------------------------------------------------------
    def _start(self):
        self.close()
        CC_CWD.mkdir(parents=True, exist_ok=True)
        cmd = [self.cli, "-p", "--model", self.model, "--input-format", "stream-json", "--output-format", "stream-json",
               "--verbose", "--system-prompt", "", "--tools", "", "--strict-mcp-config", "--safe-mode",
               "--disable-slash-commands", "--no-session-persistence"]
        if self.params.get("effort"):
            cmd += ["--effort", str(self.params["effort"])]
        env = {k: v for k, v in os.environ.items() if k not in CC_ENV_DROP}
        env.update(CC_ENV_SET)
        if self.params.get("max_tokens"):
            env["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] = str(self.params["max_tokens"])
        self._err = tempfile.TemporaryFile(mode="w+")
        self.proc = subprocess.Popen(cmd, cwd=CC_CWD, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=self._err, text=True, bufsize=1)
        self._q: queue.Queue = queue.Queue()
        threading.Thread(target=self._pump, args=(self.proc.stdout, self._q), daemon=True).start()
        self.sent, self._cum_cost, self._cum_api_ms = 0, 0.0, 0.0

    @staticmethod
    def _pump(stream, q):
        for line in stream:
            q.put(line)
        q.put(None)

    def _stderr_tail(self) -> str:
        try:
            self._err.seek(0)
            return self._err.read()[-500:]
        except Exception:
            return ""

    def close(self):
        p, self.proc = self.proc, None
        if p is None:
            return
        try:
            p.stdin.close()
            p.wait(timeout=15)
        except Exception:
            p.kill()
        try:
            self._err.close()
        except Exception:
            pass

    def _events(self, deadline: float):
        while True:
            try:
                line = self._q.get(timeout=max(0.1, deadline - time.time()))
            except queue.Empty:
                self.close()
                raise RuntimeError(f"claude CLI gave no result within {self.turn_timeout:.0f}s")
            if line is None:
                tail = self._stderr_tail()
                self.close()
                raise RuntimeError(f"claude CLI exited: {tail}")
            line = line.strip()
            if not line:
                continue
            try:
                yield json.loads(line)
            except ValueError:
                continue

    def _check_init(self, ev: dict):
        problems = []
        if ev.get("apiKeySource") not in (None, "none"):
            problems.append(f"it is using an API key ({ev.get('apiKeySource')}), which bills per token")
        if ev.get("tools"):
            problems.append(f"tools are loaded: {ev['tools']}")
        if ev.get("mcp_servers"):
            problems.append(f"MCP servers are loaded: {ev['mcp_servers']}")
        if ev.get("model") and ev["model"] != self.model:
            problems.append(f"model is {ev['model']}, expected {self.model}")
        if problems:
            self.close()
            PLAN_STOP.set()
            raise PlanLimit("refusing to run: " + "; ".join(problems))

    def _note_plan(self, info: dict):
        for name, w in (info.get("unifiedWindows") or {}).items():
            if isinstance(w, dict) and w.get("utilization") is not None:
                self.plan[name] = w["utilization"]
                self.plan[name + "_resets_at"] = w.get("resetsAt")
        if info.get("rateLimitType") and info.get("utilization") is not None:
            self.plan[info["rateLimitType"]] = info["utilization"]
        if info.get("status") == "rejected" or any(
                isinstance(v, (int, float)) and not k.endswith("_resets_at") and v >= self.plan_stop_at for k, v in self.plan.items()):
            PLAN_STOP.set()

    # -- one round ------------------------------------------------------------------------------------------------
    def chat(self, history: list[dict]) -> tuple[str, dict]:
        users = [h["content"] for h in history if h["role"] == "user"]
        if self.proc is None or len(users) == 1:
            self._start()  # a new conversation
        if history[-1]["role"] != "user" or len(users) != self.sent + 1:
            raise RuntimeError("history is out of step with the CLI conversation")
        t0 = time.time()
        self.proc.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": users[-1]}}) + "\n")
        self.proc.stdin.flush()
        self.sent += 1
        texts, res = [], None
        for ev in self._events(t0 + self.turn_timeout):
            kind = ev.get("type")
            if kind == "system" and ev.get("subtype") == "init":
                self._check_init(ev)
            elif kind == "rate_limit_event":
                self._note_plan(ev.get("rate_limit_info") or {})
            elif kind == "assistant":
                texts += [b.get("text", "") for b in (ev.get("message") or {}).get("content") or [] if b.get("type") == "text"]
            elif kind == "result":
                res = ev
                break
        dt = time.time() - t0
        if res.get("is_error") or res.get("subtype") != "success":
            msg = str(res.get("result") or res.get("subtype") or "error")
            low = msg.lower()
            if res.get("api_error_status") == 429 or any(s in low for s in ("usage limit", "hit your", "limit reached", "rate limit")):
                PLAN_STOP.set()
                raise PlanLimit(msg[:300])
            raise RuntimeError(f"claude CLI error: {msg[:300]}")
        used = set((res.get("modelUsage") or {}).keys())
        if used - {self.model}:
            PLAN_STOP.set()
            raise PlanLimit(f"the CLI answered with another model: {sorted(used)}")
        u = res.get("usage") or {}
        fresh, write, read = (int(u.get(k) or 0) for k in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"))
        out = int(u.get("output_tokens") or 0)
        thinking = int((u.get("output_tokens_details") or {}).get("thinking_tokens") or 0)
        prompt = fresh + write + read
        cum_cost, cum_api = float(res.get("total_cost_usd") or 0), float(res.get("duration_api_ms") or 0)
        meta = {"api_s": round((cum_api - self._cum_api_ms) / 1000, 3), "ttft_s": (res.get("ttft_ms") or 0) / 1000,
                "cache_read_tokens": read, "cache_write_tokens": write, "uncached_input_tokens": fresh,
                "cc_cost_usd": round(cum_cost - self._cum_cost, 6), "plan": dict(self.plan)}
        self._cum_cost, self._cum_api_ms = cum_cost, cum_api
        est = (prompt * self.price["input"] + out * self.price["output"]) / 1e6
        text = "".join(texts) if texts else str(res.get("result") or "")
        return text, {"prompt_tokens": prompt, "completion_tokens": out, "reasoning_tokens": thinking,
                      "cost_usd": round(est, 6), "latency_s": dt, "meta": meta}


def make_client(m: dict, **kw):
    """The client for one models.json entry: OpenRouter by default, `"backend": "claude-code"`, or `"backend": "local"`
    (an OpenAI-compatible server at `base_url`, such as llama.cpp's llama-server)."""
    if m.get("backend") == "claude-code":
        return ClaudeCodeClient(m["model_id"], m.get("params", {}), m.get("price_per_mtok"), **kw)
    if m.get("backend") == "local":
        return ModelClient(m["model_id"], m.get("params", {}), base_url=m["base_url"], price_per_mtok=m.get("price_per_mtok"))
    return ModelClient(m["openrouter_id"], m.get("params", {}))


def model_id(m: dict) -> str:
    return m.get("openrouter_id") or f"{m.get('backend', 'claude-code')}/{m['model_id']}"


def run_case(case: dict, client, run: int = 1, api_base: str = FHIR_API_BASE, max_round: int = MAX_ROUND,
             *, read_fhir=None) -> Trajectory:
    """`client` needs .model, .params and .chat(history) -> (text, usage)."""
    send_get_request = read_fhir or _SEND_GET
    traj = Trajectory(task_id=case["id"], model=client.model, run=run, started_at=time.time(), model_params=dict(client.params))
    traj.history.append({"role": "user", "content": build_prompt(case, api_base)})

    def inject(text):
        traj.history.append({"role": "user", "content": text})
        return text

    try:
        for rnd in range(max_round):
            try:
                content, usage = client.chat(traj.history)
            except ContextLimit as e:
                traj.steps.append(Step(round=rnd, model_output="", action="INVALID", model_error=str(e)[:500]))
                traj.status = "agent_context_limit"
                break
            except Exception as e:
                traj.steps.append(Step(round=rnd, model_output="", action="INVALID", model_error=str(e)[:500]))
                traj.status = "model_error"
                break
            traj.history.append({"role": "agent", "content": content})
            step = Step(round=rnd, model_output=content, action="INVALID", meta=usage.get("meta"), **{k: usage.get(k, 0) for k in
                        ("prompt_tokens", "completion_tokens", "reasoning_tokens", "cost_usd", "latency_s")})
            traj.steps.append(step)

            r = content.strip().replace("```tool_code", "").replace("```", "").strip()
            if r.startswith("GET"):
                url = r[3:].strip() + "&_format=json"
                step.action, step.url = "GET", url
                get_res = send_get_request(url)
                if "data" in get_res:
                    step.fhir_ok = True
                    step.env_response = inject(
                        f"Here is the response from the GET request:\n{get_res['data']}. Please call FINISH if you have got answers for all the questions and finished all the requested tasks")
                else:
                    step.fhir_ok = False
                    step.env_response = inject(f"Error in sending the GET request: {get_res['error']}")
            elif r.startswith("POST"):
                step.action = "POST"
                step.url = r.split("\n")[0][4:].strip()
                try:
                    step.payload = json.loads("\n".join(r.split("\n")[1:]))
                except Exception as e:
                    step.payload_error = str(e)
                    step.env_response = inject("Invalid POST request")
                else:
                    step.env_response = inject(
                        "POST request accepted and executed successfully. Please call FINISH if you have got answers for all the questions and finished all the requested tasks")
            elif r.startswith("FINISH("):
                step.action = "FINISH"
                traj.result = r[len("FINISH("):-1]
                traj.status = "completed"
                break
            else:
                traj.status = "agent_invalid_action"
                break
        else:
            traj.status = "task_limit_reached"
    except Exception as e:
        traj.status = "task_error"
        traj.result = None
        traj.history.append({"role": "user", "content": f"[harness error] {e}"})
    traj.wall_s = time.time() - traj.started_at
    return traj


class ScriptedClient:
    """Replays fixed agent messages: used for gold/perturbation tests and offline demos."""

    def __init__(self, messages: list[str], model: str = "scripted"):
        self.messages = list(messages)
        self.model = model
        self.params = {}

    def chat(self, history):
        n_agent = sum(1 for h in history if h["role"] == "agent")
        msg = self.messages[n_agent] if n_agent < len(self.messages) else "FINISH([])"
        return msg, {"latency_s": 0.0}
