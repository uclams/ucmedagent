"""Local model servers (llama.cpp's OpenAI-compatible API) and FHIR address rewriting for runs on another machine ($0)."""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

import ucla.agent_loop as al
from ucla.agent_loop import ContextLimit, ModelClient


def test_fhir_requests_and_responses_keep_the_study_address(monkeypatch):
    monkeypatch.setattr(al, "FHIR_FETCH_BASE", "http://127.0.0.1:18090/fhir/")
    seen = {}

    def fake_get(url, *a, **k):
        seen["url"] = url
        return {"status_code": 200, "data": '{"link": [{"url": "http://127.0.0.1:18090/fhir/Observation?patient=S9000001"}]}'}

    monkeypatch.setattr(al, "_UPSTREAM_GET", fake_get)
    res = al._SEND_GET(f"{al.FHIR_API_BASE}Observation?patient=S9000001&_format=json")
    assert seen["url"] == "http://127.0.0.1:18090/fhir/Observation?patient=S9000001&_format=json"
    assert "18090" not in res["data"] and f"{al.FHIR_API_BASE}Observation?patient=S9000001" in res["data"]
    monkeypatch.setattr(al, "_UPSTREAM_GET", lambda url, *a, **k: {"error": f"400 Client Error: Bad Request for url: {url}"})
    assert "18090" not in al._SEND_GET(f"{al.FHIR_API_BASE}Observation?bad=1")["error"]
    monkeypatch.setattr(al, "FHIR_FETCH_BASE", "")
    assert al.fetch_url(f"{al.FHIR_API_BASE}Patient") == f"{al.FHIR_API_BASE}Patient"


class _FakeLlamaServer(BaseHTTPRequestHandler):
    seen: list = []
    mode = "ok"

    def log_message(self, *a):
        pass

    def do_POST(self):
        self.seen.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        if self.mode == "context":
            code, body = 400, {"error": {"code": 400, "type": "exceed_context_size_error",
                                         "message": "the request exceeds the available context size, try increasing it"}}
        else:
            code, body = 200, {"id": "x", "object": "chat.completion", "created": 0, "model": "llama-3.3-70b-q8",
                               "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": "FINISH([1])"}}],
                               "usage": {"prompt_tokens": 1000, "completion_tokens": 10, "total_tokens": 1010},
                               "timings": {"prompt_n": 600, "prompt_ms": 1200.0, "predicted_n": 10, "predicted_ms": 300.0, "cache_n": 400}}
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


@pytest.fixture()
def server(monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1,localhost")
    srv = ThreadingHTTPServer(("127.0.0.1", 0), _FakeLlamaServer)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    _FakeLlamaServer.seen, _FakeLlamaServer.mode = [], "ok"
    yield f"http://127.0.0.1:{srv.server_address[1]}/v1"
    srv.shutdown()


def test_local_client_estimates_cost_and_sends_only_api_params(server):
    price = {"input": 0.21, "output": 0.65}
    c = ModelClient("llama-3.3-70b-q8", {"temperature": 0, "max_tokens": 4096}, base_url=server, price_per_mtok=price)
    text, u = c.chat([{"role": "user", "content": "hi"}])
    assert text == "FINISH([1])"
    assert u["cost_usd"] == pytest.approx((1000 * 0.21 + 10 * 0.65) / 1e6)
    assert u["meta"] == {"prompt_n": 600, "prompt_ms": 1200.0, "predicted_n": 10, "predicted_ms": 300.0, "cache_n": 400}
    sent = _FakeLlamaServer.seen[-1]
    assert sent["temperature"] == 0 and sent["max_tokens"] == 4096
    assert not {"usage", "backend", "base_url", "price_per_mtok", "cost_basis", "billing"} & set(sent)
    assert c.params["backend"] == "local" and c.params["price_per_mtok"] == price


def test_local_context_overflow_is_a_context_limit(server):
    _FakeLlamaServer.mode = "context"
    c = ModelClient("llama-3.3-70b-q8", {"temperature": 0}, base_url=server)
    with pytest.raises(ContextLimit):
        c.chat([{"role": "user", "content": "hi"}])
    assert len(_FakeLlamaServer.seen) == 1  # terminal, not retried
