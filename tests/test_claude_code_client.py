"""ClaudeCodeClient against a fake `claude` CLI: parsing, the API-price estimate, and the refusal checks ($0)."""
import json
import os
import stat
import sys
import textwrap

import pytest

from ucla.agent_loop import PLAN_STOP, ClaudeCodeClient, PlanLimit, run_case

PRICE = {"input": 4.0, "output": 20.0}
FAKE = textwrap.dedent('''\
    import json, os, sys
    scenario = os.environ.get("FAKE_CC", "ok")
    replies = ["GET http://localhost:8080/fhir/Patient?identifier=S9000001", 'FINISH(["S9000001"])']
    emit = lambda ev: print(json.dumps(ev), flush=True)
    for i, line in enumerate(sys.stdin):
        msg = json.loads(line)
        assert msg["type"] == "user" and msg["message"]["role"] == "user"
        if i == 0:
            emit({"type": "system", "subtype": "init", "model": "claude-opus-5-5", "tools": [], "mcp_servers": [],
                  "apiKeySource": "ANTHROPIC_API_KEY" if scenario == "apikey" else "none"})
            emit({"type": "rate_limit_event", "rate_limit_info": {"status": "allowed", "unifiedWindows":
                  {"seven_day": {"utilization": 0.95 if scenario == "nearly_full" else 0.3, "resetsAt": 1}}}})
        if scenario == "limit":
            emit({"type": "result", "subtype": "success", "is_error": True, "result": "You've hit your limit", "api_error_status": 429})
            continue
        emit({"type": "assistant", "message": {"content": [{"type": "thinking", "thinking": "..."},
                                                           {"type": "text", "text": replies[min(i, 1)]}]}})
        emit({"type": "result", "subtype": "success", "is_error": False, "result": replies[min(i, 1)],
              "duration_api_ms": 1000.0 * (i + 1), "ttft_ms": 400, "total_cost_usd": 0.01 * (i + 1),
              "usage": {"input_tokens": 10, "cache_creation_input_tokens": 1000, "cache_read_input_tokens": 500 * i,
                        "output_tokens": 50, "output_tokens_details": {"thinking_tokens": 20}},
              "modelUsage": {"claude-opus-5-5": {}}})
''')


@pytest.fixture()
def cli(tmp_path):
    p = tmp_path / "claude"
    p.write_text(f"#!{sys.executable}\n" + FAKE)
    p.chmod(p.stat().st_mode | stat.S_IEXEC)
    PLAN_STOP.clear()
    yield str(p)
    PLAN_STOP.clear()
    os.environ.pop("FAKE_CC", None)


def client(cli):
    return ClaudeCodeClient("claude-opus-5-5", {"effort": "high"}, PRICE, cli=cli, turn_timeout=30)


def test_conversation_tokens_cost_and_meta(cli):
    case = {"id": "task1_test", "context": "", "instruction": "What is the MRN of patient S9000001?"}
    c = client(cli)
    tr = run_case(case, c, read_fhir=lambda url: {"data": json.dumps({"entry": []})})
    c.close()
    assert tr.status == "completed" and tr.result == '["S9000001"]'
    assert [s.action for s in tr.steps] == ["GET", "FINISH"]
    s1, s2 = tr.steps
    assert s1.model_output.startswith("GET ") and "thinking" not in s1.model_output
    assert (s1.prompt_tokens, s2.prompt_tokens) == (1010, 1510)  # fresh + cache write + cache read
    assert (s1.completion_tokens, s1.reasoning_tokens) == (50, 20)
    assert s1.cost_usd == pytest.approx((1010 * 4 + 50 * 20) / 1e6)  # every input token at the uncached rate
    assert s2.meta["cc_cost_usd"] == pytest.approx(0.01) and s2.meta["api_s"] == pytest.approx(1.0)  # deltas of running totals
    assert s1.meta["plan"]["seven_day"] == 0.3 and not PLAN_STOP.is_set()
    assert tr.model_params["backend"] == "claude-code" and tr.model_params["price_per_mtok"] == PRICE


def test_refuses_api_key_billing(cli):
    os.environ["FAKE_CC"] = "apikey"
    with pytest.raises(PlanLimit, match="API key"):
        client(cli).chat([{"role": "user", "content": "hi"}])
    assert PLAN_STOP.is_set()


def test_usage_limit_stops_new_work(cli):
    os.environ["FAKE_CC"] = "limit"
    with pytest.raises(PlanLimit, match="hit your limit"):
        client(cli).chat([{"role": "user", "content": "hi"}])
    assert PLAN_STOP.is_set()


def test_stop_level_is_flagged_without_failing_the_turn(cli):
    os.environ["FAKE_CC"] = "nearly_full"
    c = client(cli)
    text, usage = c.chat([{"role": "user", "content": "hi"}])
    c.close()
    assert text.startswith("GET ") and PLAN_STOP.is_set()
