"""Load Stanford's refsol.py (and our UCLA graders) without the AgentBench server stack.

refsol.py does `from .utils import *`, so we build a tiny synthetic package containing the
upstream utils.py and refsol.py, executed unmodified.
"""
from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import sys
import threading
import types
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM_TASK_DIR = ROOT / "benchmark" / "src" / "server" / "tasks" / "medagentbench"
PKG = "_mab_refsol"
_LOCK = threading.RLock()


def _load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def _ensure_pkg():
    with _LOCK:
        if f"{PKG}.utils" in sys.modules:
            return
        _ensure_pkg_unlocked()


def _ensure_pkg_unlocked():
    pkg = types.ModuleType(PKG)
    pkg.__path__ = [str(UPSTREAM_TASK_DIR)]
    sys.modules[PKG] = pkg
    _load_module(f"{PKG}.utils", UPSTREAM_TASK_DIR / "utils.py")


_refsol = None
_ucla = None


def refsol():
    global _refsol
    with _LOCK:
        return _refsol_unlocked()


def _refsol_unlocked():
    global _refsol
    if _refsol is None:
        _ensure_pkg()
        path = UPSTREAM_TASK_DIR / "refsol.py"
        if not path.exists():
            raise FileNotFoundError(
                f"{path} missing: copy refsol.py from the Stanford Box link (see README)."
            )
        _refsol = _load_module(f"{PKG}.refsol", path)
    return _refsol


def ucla_graders():
    with _LOCK:
        return _ucla_unlocked()


def _ucla_unlocked():
    global _ucla
    if _ucla is None:
        refsol()  # refsol_ucla imports helpers from .refsol
        _ucla = _load_module(f"{PKG}.refsol_ucla", ROOT / "ucla" / "graders" / "refsol_ucla.py")
    return _ucla


def upstream_utils():
    _ensure_pkg()
    return sys.modules[f"{PKG}.utils"]


# --- Shims matching the AgentBench objects refsol inspects -------------------------------

@dataclass
class HistoryItem:
    role: str  # "user" | "agent"
    content: str


@dataclass
class Results:
    history: list[HistoryItem]
    result: str | None  # raw text inside FINISH( ... )
    status: str = "completed"
    extra: dict = field(default_factory=dict)


def results_from_history(history: list[dict], result: str | None, status: str = "completed") -> Results:
    return Results([HistoryItem(h["role"], h["content"]) for h in history], result, status)


def grader_for(task_id: str):
    prefix = task_id.split("_")[0]
    fn = getattr(refsol(), prefix, None)
    if fn is None:
        fn = getattr(ucla_graders(), prefix, None)
    if fn is None:
        raise KeyError(f"No grader named {prefix} in refsol.py or refsol_ucla.py")
    return fn


class _PerThreadStdout:
    """sys.stdout that sends a thread's writes to that thread's buffer while grade() captures it.

    contextlib.redirect_stdout swaps the process-wide sys.stdout, so with several grading threads one task's grader
    output (and the runner's progress lines) could land in another task's grader_log, and the console could go silent.
    """

    def __init__(self, default):
        self.default = default
        self.local = threading.local()

    def write(self, s):
        return (getattr(self.local, "buf", None) or self.default).write(s)

    def flush(self):
        return (getattr(self.local, "buf", None) or self.default).flush()

    def __getattr__(self, name):  # encoding, isatty, fileno, ... come from the real stream
        return getattr(self.default, name)


_STDOUT_LOCK = threading.Lock()


@contextlib.contextmanager
def _capture_stdout():
    with _STDOUT_LOCK:
        if not isinstance(sys.stdout, _PerThreadStdout):
            sys.stdout = _PerThreadStdout(sys.stdout)
        proxy = sys.stdout
    buf, prev = io.StringIO(), getattr(proxy.local, "buf", None)
    proxy.local.buf = buf
    try:
        yield buf
    finally:
        proxy.local.buf = prev


def grade(case: dict, results: Results, fhir_api_base: str) -> dict:
    """Mirror upstream eval(): result None -> not graded (counts as incorrect)."""
    if results.result is None:
        return {"correct": False, "grader_log": f"no FINISH ({results.status})"}
    correct = False
    with _capture_stdout() as buf:
        try:
            correct = grader_for(case["id"])(case, results, fhir_api_base) is True
        except Exception as e:  # upstream eval() swallows grader exceptions as False
            print(f"grader exception: {e!r}")
            correct = False
    return {"correct": correct, "grader_log": buf.getvalue().strip()}


def load_json(path: Path | str):
    with open(path) as f:
        return json.load(f)
