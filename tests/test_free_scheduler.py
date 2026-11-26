import json
from types import SimpleNamespace

from scripts import free_scheduler as s


def test_only_free_text_endpoints():
    model = {"id": "org/model:free", "architecture": {"output_modalities": ["text"]},
             "pricing": {"prompt": "0", "completion": "0"}}
    assert s.free_models([model, dict(model, id="org/model"), dict(model, pricing={}),
                          dict(model, pricing=dict(model["pricing"], request="1"))]) == [model["id"]]


def test_worklist_and_synthetic_boundary(monkeypatch):
    cases = s.case_list()
    assert len(cases) == len({t["id"] for t in cases})
    cohort = json.loads((s.ROOT / "data/synthetic/cohort.json").read_text())["patients"]
    assert {t["eval_MRN"] for t in cases} == {p["mrn"] for p in cohort}
    assert len([t for t in cases if t["id"].startswith("task7_")]) >= 50
    def unexpected(*args, **kwargs):
        raise AssertionError("out-of-scope query reached the network")
    monkeypatch.setattr(s.requests, "get", unexpected)
    mrn = "S9000021"
    for url in ["https://other.example/fhir/Patient", s.FHIR_API_BASE+"Observation",
                s.FHIR_API_BASE+"Patient/other", s.FHIR_API_BASE+"Observation?patient=other",
                s.FHIR_API_BASE+"Observation?patient="+mrn+"&_include=*"]:
        assert "error" in s.synthetic_read(url, mrn)


def test_hourly_and_minute_limits_survive_restart(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test")
    now = [10000.0]
    monkeypatch.setattr(s.time, "time", lambda: now[0])
    monkeypatch.setattr(s.time, "sleep", lambda d: now.__setitem__(0, now[0]+d))
    monkeypatch.setattr(s.requests, "get", lambda *a, **k: SimpleNamespace(
        raise_for_status=lambda: None, json=lambda: {"data": {"free_model_daily_requests": {"remaining": 1000}}}))
    state = s.State(tmp_path, 21)
    for i in range(20):
        state.acquire(str(i))
    assert 57 <= now[0]-10000 < 60
    state.db.close()
    state = s.State(tmp_path, 21)
    state.acquire("another")
    assert 60 <= now[0]-10000 < 62
    state.acquire("another")
    assert now[0] >= 13600


def test_checkpoint_reuse_and_zero_daily_allowance(tmp_path, monkeypatch):
    import pytest
    monkeypatch.setenv("OPENROUTER_API_KEY", "test")
    monkeypatch.setattr(s.requests, "get", lambda *a, **k: SimpleNamespace(
        raise_for_status=lambda: None, json=lambda: {"data": {"free_model_daily_requests": {"remaining": 0}}}))
    state = s.State(tmp_path, 0)
    with pytest.raises(RuntimeError, match="daily quota exhausted"):
        state.acquire("model")
    assert state.db.execute("SELECT count(*) FROM calls").fetchone()[0] == 0
    history = [{"role": "user", "content": "sample"}]
    key = s.hashlib.sha256(json.dumps(history).encode()).hexdigest()
    state.db.execute("INSERT INTO turns VALUES (?,?,?)", ("job", key, json.dumps(["FINISH([92])", {}])))
    state.db.close()
    resumed = s.State(tmp_path, 0)
    assert s.FreeClient(resumed, "org/model:free", "job").chat(history)[0] == "FINISH([92])"
    assert resumed.until("another-model") > s.time.time()


def test_interrupted_multiturn_case_replays_once(tmp_path, monkeypatch):
    import pytest
    monkeypatch.setenv("OPENROUTER_API_KEY", "test")
    case = next(c for c in s.case_list() if c["id"] == "task7_u24")
    model, job = "org/model:free", s.job_key("org/model:free", case, 1)
    state = s.State(tmp_path, 0)
    state.db.execute("INSERT INTO jobs(job,tried) VALUES (?,0)", (job,))
    monkeypatch.setattr(s.State, "acquire", lambda self, m: None)
    reads = []
    def read(url, mrn):
        if "Observation" in url:
            reads.append(url)
        return {"data": str(len(reads))}
    monkeypatch.setattr(s, "synthetic_read", read)
    answers = iter(["GET "+s.FHIR_API_BASE+"Observation?patient=S9000021&code=GLU", None, "FINISH([92])"])
    def post(*args, **kwargs):
        text = next(answers)
        if text is None:
            raise RuntimeError("provider interrupted")
        return SimpleNamespace(ok=True, json=lambda: {"usage": {"cost": 0, "prompt_tokens": 10, "completion_tokens": 4},
                               "choices": [{"message": {"content": text}}]})
    monkeypatch.setattr(s.requests, "post", post)
    monkeypatch.setattr(s, "grade", lambda *args: {"correct": True, "grader_log": ""})
    with pytest.raises(RuntimeError, match="provider interrupted"):
        s.execute(state, model, case, 1)
    state.db.close()
    state = s.State(tmp_path, 0)
    s.execute(state, model, case, 1)
    s.execute(state, model, case, 1)
    record = json.loads(next(tmp_path.rglob("*.json")).read_text())
    assert len(reads) == 1 and record["result"] == "[92]" and record["totals"]["n_steps"] == 2
    assert state.db.execute("SELECT done FROM jobs").fetchone() == (1,)
