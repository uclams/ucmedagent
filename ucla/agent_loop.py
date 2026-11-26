"""Faithful port of upstream MedAgentBench.start_sample (src/server/tasks/medagentbench/__init__.py).

Same prompt (extracted verbatim from the upstream file at import time), same function list, same
parsing of GET/POST/FINISH, same injected user messages, same max_round. Differences, by design:
  * the model is called through OpenRouter's OpenAI-compatible API instead of AgentBench's client;
  * every step is recorded with the exact FHIR URL, the response, tokens, cost and latency.
"""
from __future__ import annotations

import json
import os
import re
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
_SEND_GET = upstream_utils().send_get_request  # resolved once, single-threaded, at import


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


class ModelClient:
    """OpenRouter chat client. `params` are passed through (temperature, max_tokens, reasoning ...)."""

    def __init__(self, model: str, params: dict | None = None):
        key = os.environ.get("OPENROUTER_API_KEY")
        if not key:
            raise RuntimeError("OPENROUTER_API_KEY is not set")
        self.client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=key, timeout=180)
        self.model = model
        self.params = params or {}

    def chat(self, history: list[dict]) -> tuple[str, dict]:
        messages = [{"role": "assistant" if h["role"] == "agent" else "user", "content": h["content"]} for h in history]
        extra = {"usage": {"include": True}}
        for k in ("reasoning", "provider"):
            if k in self.params:
                extra[k] = self.params[k]
        kwargs = {k: v for k, v in self.params.items() if k not in ("reasoning", "provider")}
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
                return text, usage
            except Exception as e:  # retry transient errors (429/5xx/timeouts); context overflow is terminal
                msg = str(e).lower()
                if any(k in msg for k in ("context length", "context_length", "maximum context", "too many tokens", "prompt is too long")):
                    raise ContextLimit(str(e)) from e
                if "error code: 401" in msg or "error code: 402" in msg or "error code: 403" in msg:
                    raise
                last_err = e
                time.sleep(min(120, 5 * 2 ** attempt))
        raise RuntimeError(f"model call failed after retries: {last_err!r}")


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
            step = Step(round=rnd, model_output=content, action="INVALID", **{k: usage.get(k, 0) for k in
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
