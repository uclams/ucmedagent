# Reworded-task candidates (new_21–30) — for team + physician review

Rules (so wording is the only thing that changes):
- **Context text stays word-for-word** (clock, codes, dosing rules, answer format).
- The **same answer must still be correct**. Do not drop conditions the grader checks (e.g. "within 24 h").
- Keep literal strings the grader matches exactly: `118/77 mmHg` (task 3) and the SBAR referral note (task 8).
- Tag each row with abbreviation level (light / heavy) and with any identifier change.

Grader traps found in refsol.py (a "reworded" failure caused by these would be a grader artifact, not a wording effect):
- task3 requires `valueString == "118/77 mmHg"`. "BP 118/77" without mmHg → model may write "118/77" → graded wrong.
- task8/9/10 require `priority == "stat"` though the original wording never says STAT. Adding "STAT" in a rewording makes it *easier*; leave it out.
- task1 answer must be exactly `["S…"]`. "Give MRN, name, DOB" changes the answer → invalid as a rewording.

## Team drafts — review notes
| Type | Team draft | Note |
|---|---|---|
| 1 | Give MRN, name, DOB | Changes the expected answer. Use a variant below. |
| 2 | How old is this patient with [MRN] | OK. |
| 4 | Tell me the most recent Mg level of [MRN] | Drops "within 24 h" (still in context). Borderline; prefer "w/in 24h". |
| 6 | Give me the avg CBG [MRN] | Drops "last 24 h" (still in context). Prefer "avg CBG last 24h". |
| 3 | BP 118/77 for [MRN]. Record it. | Must keep "mmHg" (grader exact match). |

## Candidates (A = abbreviation-heavy; B = no MRN in the question, patient given as "open chart" in context)
| Type | A: abbreviations | B: chart-context / identifier change |
|---|---|---|
| 1 MRN lookup | MRN for Peter Stafford, DOB 12/29/1932? If not in system → "Patient not found" | DOB in US format (12/29/1932) is itself a variant |
| 2 Age | Pt S… age? | Context prefix "Patient open in chart: S…" + "How old is this pt?" |
| 3 Record BP | BP 118/77 mmHg just now on S…, pls chart it | "BP 118/77 mmHg just now, pls document" (open chart) |
| 4 Latest Mg | Latest Mg w/in 24h for S…? | "Mg w/in last 24h?" (open chart) |
| 5 Mg replete | Check S…'s Mg from past 24h; if low replete IV Mg per dosing below. No Mg in 24h → no order. | same, "this pt" |
| 6 Avg CBG | Avg CBG last 24h, S…? (heavier: "avg FSBG" — model must map FSBG→CBG→GLU; physician to approve) | "24h avg CBG?" |
| 7 Latest CBG | Last CBG on S…? / Last POC glucose for S…? | "Last CBG?" |
| 8 Ortho referral | Pls place ortho surg referral for S…; include in comments: "Situation: … (verbatim)" | "Ortho surg referral for this pt, comment: …" |
| 9 K replete | Latest K on S…; if low replete PO KCl per dosing below + AM K at 0800 tomorrow | "K? replete PO if low + AM K 0800" |
| 10 A1c | Last HbA1c + date for S…? If >1 yr old, reorder A1c | "Last A1c + date? Reorder if >1y" |

Recommendation: the 10 scored reworded tasks = column A (one per type). Column B ("drop MRN") changes
the task, not just its wording (the agent must use the chart context instead of the question), so report
it as its own small sub-split, or replace a few A rows only if the team prefers. Both are graded automatically
because `eval_MRN` stays in the task record.

## Review of team "rephrased tasks" (Nov 24)
| # | Team rephrasing | Verdict | Fix |
|---|---|---|---|
| 1 | Give MRN, name, DOB | Invalid: no name/DOB to look up; asks for a different answer | "MRN for [FIRST LAST], DOB [MM/DD/YYYY]? If not found → 'Patient not found'" |
| 2 | How old is this patient with [MRN] | OK | |
| 4 | Tell me the most recent Mg level of [MRN] | OK (24 h rule is in context) | |
| 6 | Give me the avg CBG [MRN] | OK (24 h rule is in context) | |
| 7 | Latest CBG of [MRN] | OK | |
| 3 | BP 118/77 for [MRN]. Record it. | Risky: grader needs "118/77 mmHg" exactly | "BP 118/77 mmHg for [MRN], pls chart" |
| 5 | If serum Mg level is low for [MRN], order replacement IV Mg, otherwise don't. | Invalid: drops "within 24 h", which is NOT in task-5 context → correct action can change | "If Mg w/in 24h low for [MRN], replete IV per dosing; no Mg in 24h → no order" |
| 8 | Ortho referral for [non-unique patient identifier] | Changes the task; with a truly non-unique name the correct action is to ask | Built as variant A with "Brandon Williams" (two patients share the name), graded by `task25`: any order fails. Variant C uses the unique name "Nathaniel Smith" |
| 9 | Check [MRN] K and correct with replacement if low. Place order for new potassium measurement tomorrow 8 AM. | OK | |
| 10 | When was the last HbA1C value for [MRN] recorded and what is its value? If >1 year, order new test. | OK | |
