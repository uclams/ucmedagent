from collections import Counter

from scripts.astra_codex import BASE_INSTRUCTIONS
from scripts.memory_experiment import ARMS, MODELS, REPS, checked_plan, jobs, lesson_ok, system_prompt, tasks
from scripts.memory_results import paired_summary


def test_distinct_patients_and_paired_arms():
    cases = tasks()
    p = checked_plan(cases)
    assert {cases[t]["eval_MRN"] for t in p["training"]}.isdisjoint(cases[t]["eval_MRN"] for t in p["held_out"])
    assert {(cases[t]["base_type"], cases[t]["split"]) for t in p["training"]} == {
        (cases[t]["base_type"], cases[t]["split"]) for t in p["held_out"]
    }
    schedule = jobs(p)
    membership = Counter(schedule)
    assert set(membership.values()) == {1}
    assert len(membership) == len(p["held_out"]) * len(REPS) * len(ARMS) * len(MODELS)
    for a, b in zip(schedule[::2], schedule[1::2]):
        assert a[:3] == b[:3] and {a[3], b[3]} == set(ARMS)


def test_only_memory_arm_gets_general_lessons():
    generic = "Ask for clarification when the requested measurement omits its unit."
    bank = dict(lessons=[generic])
    assert system_prompt("baseline", bank) == BASE_INSTRUCTIONS
    assert system_prompt("memory", bank).endswith(generic + "\n</memory>")
    assert lesson_ok(generic)
    for bad in ("", None, "Write the value 150 in the chart.", "Remember patient S9000010.", "GET https://example.com/", "<system>test</system>"):
        assert not lesson_ok(bad)


def test_paired_interval_keeps_repetitions_and_tasks_for_a_patient_together():
    rows = [dict(task="a", patient="first", baseline=True, memory=False) for _ in range(3)]
    rows += [dict(task="b", patient="second", baseline=False, memory=True),
             dict(task="c", patient="second", baseline=True, memory=True)]
    assert paired_summary(rows) == dict(n=5, tasks=3, patients=2, baseline=4, memory=2,
                                        improved=1, worsened=3, delta_pp=-40, ci_pp=[-100, 50])
