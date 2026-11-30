from collections import Counter

import pytest

from scripts.memory_experiment import ARMS, checked_plan, tasks
from scripts.memory_openrouter import CONFIG, MODELS, PRIVATE, conditions, jobs, run_file
from scripts.memory_router_client import BUDGET, BudgetStop, Ledger, MeteredClient


def test_held_out_pairs_and_isolated_storage():
    plan = checked_plan(tasks())
    visits = list(jobs(plan))
    assert len(visits) == len(set(visits)) == 996
    for first, second in zip(visits[::2], visits[1::2]):
        assert first[:3] == second[:3] and {first[3], second[3]} == set(ARMS)
    assert set(plan["held_out"]).isdisjoint(plan["training"])
    counts = Counter((m, a) for m, _, _, a in visits)
    assert all(counts[m, a] == 249 for m in MODELS for a in ARMS)
    assert PRIVATE.parent.name == "raw"
    assert all(run_file(*job).is_relative_to(PRIVATE) for job in visits)


def test_metered_system_prompt_and_resume(monkeypatch, tmp_path):
    model = MODELS[0]
    plan = {"frozen": True}
    bank = {"lessons": ["Check the time window when reading the chart."]}
    settings = conditions(plan, {model: bank})
    submitted = []
    def send(_url, **kwargs):
        submitted.append(kwargs["json"])
        class Response:
            status_code = 200
            def json(self):
                return dict(choices=[dict(message=dict(content="answer"))], id=f"gen-{len(submitted)}", provider="fake",
                            usage=dict(prompt_tokens=20, completion_tokens=2, cost=0.000012))
        return Response()
    monkeypatch.setenv("OPENROUTER_API_KEY", "test")
    monkeypatch.setattr("scripts.memory_router_client.requests.post", send)
    path = tmp_path / "ledger"
    history = [{"role": "user", "content": "chart"}, {"role": "agent", "content": "GET"}, {"role": "user", "content": "values"}]
    for reconnect in range(2):
        ledger = Ledger(path)
        for arm in ARMS:
            c = MeteredClient(ledger, model, CONFIG[model], arm, arm, settings[model, arm][0])
            assert c.chat(history)[0] == "answer"
        assert ledger.db.execute("SELECT sum(amount) FROM calls").fetchone()[0] == 24000
        ledger.db.close()
    assert len(submitted) == 2
    base, memory = submitted
    assert [m["role"] for m in base["messages"]] == ["user", "assistant", "user"]
    assert memory["messages"][1:] == base["messages"]
    assert memory["messages"][0] == {"role": "system", "content": settings[model, "memory"][0]}
    assert {k:v for k,v in base.items() if k != "messages"} == {k:v for k,v in memory.items() if k != "messages"}


def test_uncertain_call_carries_reservation_across_restart_and_stops_at_cap(tmp_path):
    path = tmp_path / "ledger"
    ledger = Ledger(path)
    (call, _) = ledger.reserve("a", MODELS[0], "learn", "fingerprint")
    reserved = ledger.db.execute("SELECT amount FROM calls WHERE id=?", (call,)).fetchone()[0]
    ledger.db.execute("""INSERT INTO calls(job,model,phase,fingerprint,state,amount)
                         VALUES ('previous','test','learn','previous','done',?)""", (BUDGET-reserved,))
    ledger.db.close()
    recovered = Ledger(path)
    assert recovered.db.execute("SELECT state,amount FROM calls WHERE id=?", (call,)).fetchone() == ("unknown", reserved)
    with pytest.raises(BudgetStop):
        recovered.reserve("next", MODELS[1], "memory", "other")


def test_missing_bill_stops_with_full_reservation(monkeypatch, tmp_path):
    class Response:
        status_code = 200
        def json(self):
            return {"id": "incomplete", "choices": [{"message": {"content": "answer"}}]}
    monkeypatch.setenv("OPENROUTER_API_KEY", "test")
    monkeypatch.setattr("scripts.memory_router_client.requests.post", lambda *args, **kwargs: Response())
    ledger = Ledger(tmp_path / "ledger")
    model = MODELS[0]
    with pytest.raises(BudgetStop):
        MeteredClient(ledger, model, CONFIG[model], "job", "learn").chat([{"role": "user", "content": "test"}])
    state, amount = ledger.db.execute("SELECT state,amount FROM calls").fetchone()
    assert state == "unknown" and amount > 0


def test_nested_provider_context_error_is_a_benchmark_outcome(monkeypatch, tmp_path):
    from ucla.agent_loop import ContextLimit
    class Response:
        status_code = 400
        def json(self):
            return {"error": {"message": "Provider returned error", "code": 400,
                              "metadata": {"raw": "This prompt exceeds the maximum context length."}}}
    monkeypatch.setenv("OPENROUTER_API_KEY", "test")
    monkeypatch.setattr("scripts.memory_router_client.requests.post", lambda *args, **kwargs: Response())
    ledger = Ledger(tmp_path / "ledger")
    m = MODELS[1]
    with pytest.raises(ContextLimit):
        MeteredClient(ledger, m, CONFIG[m], "job", "memory").chat([{"role": "user", "content": "long prompt"}])
    assert not ledger.stop.is_set()
    assert ledger.db.execute("SELECT amount,detail FROM calls").fetchone() == (0, "400:context_length")


def test_attached_recovery_keeps_inflight_reservation(tmp_path):
    path = tmp_path / "ledger"
    active = Ledger(path)
    original, _ = active.reserve("ongoing", MODELS[0], "memory", "first")
    attached = Ledger(path, recover_abandoned=False)
    assert attached.db.execute("SELECT state FROM calls WHERE id=?", (original,)).fetchone() == ("pending",)
    retried, _ = attached.reserve("interrupted", MODELS[1], "memory", "second")
    attached.finish(retried, "error", cost=0, detail="400:context_length")
    active.finish(original, "done", cost=0.00001)
    assert attached.db.execute("SELECT sum(amount),count(*) FROM calls").fetchone() == (10000, 2)
