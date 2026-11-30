"""Meter OpenRouter study requests before dispatch and retain receipts in the private archive."""
import json
import math
import os
import sqlite3
import threading
import time
from decimal import Decimal

import requests

from scripts.memory_experiment import digest
from ucla.agent_loop import ContextLimit

API = "https://openrouter.ai/api/v1"
BUDGET = 5_000_000_000  # nanodollars
# Context window and maximum USD per million input/output tokens, identical in both arms.
LIMITS = {"llama-3.3-70b": (131072, 0.25, 0.55), "gemma-4-26b": (262144, 0.10, 0.35)}


def nanodollars(value):
    return math.ceil(Decimal(str(value)) * 10**9)


def context_rejection(error):
    # Some providers wrap the cause inside metadata.raw under "Provider returned error".
    # Match the same overflow categories as the original study client.
    message = json.dumps(error, ensure_ascii=False).lower()
    return any(term in message for term in ("context length", "context_length", "maximum context", "too many tokens",
               "prompt is too long", "exceeds the available context", "exceed_context_size", "context size",
               "context window", "maximum number of tokens", "input is too long", "input too long"))


class BudgetStop(RuntimeError):
    pass


class Ledger:
    def __init__(self, path, *, recover_abandoned=True):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("""CREATE TABLE IF NOT EXISTS calls (
            id INTEGER PRIMARY KEY, job TEXT NOT NULL, model TEXT NOT NULL, phase TEXT NOT NULL,
            fingerprint TEXT NOT NULL, state TEXT NOT NULL, amount INTEGER NOT NULL,
            generation TEXT, provider TEXT, answer TEXT, detail TEXT)""")
        self.db.execute("CREATE INDEX IF NOT EXISTS call_cache ON calls(job, fingerprint, state)")
        # A call outstanding when the prior process exited may have been billed.
        if recover_abandoned:
            self.db.execute("UPDATE calls SET state='unknown' WHERE state='pending'")
        self.cv = threading.Condition()
        self.stop = threading.Event()
        self.reason = ""

    def halt(self, reason):
        with self.cv:
            self.reason = reason
            self.stop.set()
            self.cv.notify_all()

    def reserve(self, job, model, phase, fingerprint):
        context, p, c = LIMITS[model]
        # Charge at the more expensive token rate for an entire context window. Fixed
        # request fees are excluded by routing. Round upward and allow receipt rounding.
        ceiling = math.ceil(context * max(p, c) * 1000) + 100_000
        with self.cv:
            cached = self.db.execute("SELECT answer FROM calls WHERE job=? AND fingerprint=? AND state='done'",
                                     (job, fingerprint)).fetchone()
            if cached:
                return None, json.loads(cached[0])
            while not self.stop.is_set():
                self.db.execute("BEGIN IMMEDIATE")
                try:
                    total, pending = self.db.execute(
                        "SELECT coalesce(sum(amount),0),count(CASE WHEN state='pending' THEN 1 END) FROM calls").fetchone()
                    if total + ceiling <= BUDGET:
                        call = self.db.execute("""INSERT INTO calls(job,model,phase,fingerprint,state,amount)
                            VALUES(?,?,?,?,'pending',?)""", (job, model, phase, fingerprint, ceiling))
                        self.db.execute("COMMIT")
                        return call.lastrowid, None
                    self.db.execute("COMMIT")
                except Exception:
                    self.db.execute("ROLLBACK")
                    raise
                if not pending:
                    self.halt("Combined study budget cannot cover another request")
                    break
                self.cv.wait(3)
            raise BudgetStop(self.reason)

    def finish(self, call, state, *, cost=None, generation=None, provider=None, answer=None, detail=None):
        with self.cv:
            held = self.db.execute("SELECT amount FROM calls WHERE id=?", (call,)).fetchone()[0]
            amount = held if cost is None else nanodollars(cost)
            self.db.execute("""UPDATE calls SET state=?, amount=?, generation=?, provider=?, answer=?, detail=?
                               WHERE id=?""",
                            (state, amount, generation, provider, json.dumps(answer) if answer else None, detail, call))
            if amount < 0 or amount > held:
                self.halt("Provider returned a charge outside the routing bounds")
            self.cv.notify_all()


class MeteredClient:
    def __init__(self, ledger, key, config, job, phase, system=""):
        self.ledger, self.key, self.job, self.phase, self.system = ledger, key, job, phase, system
        self.model = config["openrouter_id"]
        _, p, c = LIMITS[key]
        self.params = dict(config["params"], provider={"max_price": {"prompt": p, "completion": c, "request": 0}})

    def chat(self, history):
        messages = [{"role": "assistant" if h["role"] == "agent" else "user", "content": h["content"]} for h in history]
        if self.system:
            messages.insert(0, {"role": "system", "content": self.system})
        payload = dict(model=self.model, messages=messages, usage={"include": True}, **self.params)
        fingerprint = digest(payload)
        headers = {"Authorization": "Bearer " + os.environ["OPENROUTER_API_KEY"]}
        for attempt in range(6):
            call, cached = self.ledger.reserve(self.job, self.key, self.phase, fingerprint)
            if cached is not None:
                return cached
            start = time.monotonic()
            try:
                response = requests.post(API + "/chat/completions", json=payload, headers=headers, timeout=(15, 180))
            except requests.RequestException as exc:
                self.ledger.finish(call, "unknown", detail=type(exc).__name__)
                time.sleep(min(2**attempt, 20))
                continue
            try:
                data = response.json()
            except ValueError:
                data = {}
            if not isinstance(data, dict):
                data = {}
            error = data.get("error") or {}
            status = int(error.get("code") or response.status_code)
            generation = data.get("id")
            provider = data.get("provider")
            usage = data.get("usage") or {}
            cost = usage.get("cost")
            if status >= 400 or error:
                # Explicit pre-generation rejections carry no bill. Hold the reservation
                # on ambiguous upstream failures unless OpenRouter supplies actual usage.
                rejected = status in (400, 401, 402, 403, 404, 413, 422, 429) and not generation
                overflow = status in (400, 413, 422) and context_rejection(error)
                detail = f"{status}:context_length" if overflow else str(status)
                if not overflow and status in (400, 413, 422):
                    detail += ":" + json.dumps(error, ensure_ascii=False)[:1200]
                self.ledger.finish(call, "error" if cost is not None or rejected else "unknown",
                                   cost=cost if cost is not None else (0 if rejected else None),
                                   generation=generation, provider=provider, detail=detail)
                reason = str(error.get("message", "")).lower()
                if overflow:
                    raise ContextLimit("OpenRouter context length reached")
                if status in (401, 402, 403, 404) or (status in (400, 422) and "provider returned error" not in reason):
                    self.ledger.halt(f"OpenRouter HTTP {status}: {reason[:180]}")
                    raise BudgetStop(self.ledger.reason)
                try:
                    delay = float(response.headers.get("Retry-After", 0))
                except ValueError:
                    delay = 0
                if self.ledger.stop.wait(max(delay, min(2**attempt, 30))):
                    raise BudgetStop(self.ledger.reason)
                continue
            choices = data.get("choices") or []
            if cost is None or not choices:
                self.ledger.finish(call, "unknown" if cost is None else "error", cost=cost,
                                   generation=generation, provider=provider, detail="incomplete receipt")
                if cost is None:
                    self.ledger.halt("OpenRouter omitted billing information from a successful response")
                    raise BudgetStop(self.ledger.reason)
                continue
            selected = choices[0]
            text = selected.get("message", {}).get("content") or ""
            billed = dict(prompt_tokens=usage["prompt_tokens"], completion_tokens=usage["completion_tokens"],
                          reasoning_tokens=(usage.get("completion_tokens_details") or {}).get("reasoning_tokens", 0),
                          cost_usd=cost, latency_s=round(time.monotonic()-start, 3),
                          meta=dict(generation=generation, provider=provider, model=data.get("model")))
            self.ledger.finish(call, "done", cost=cost, generation=generation, provider=provider, answer=[text, billed])
            return text, billed
        raise RuntimeError("OpenRouter transient failures exhausted this attempt")
