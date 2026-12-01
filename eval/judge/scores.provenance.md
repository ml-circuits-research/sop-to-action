# Judge provenance — `eval/judge/scores.json`

- **Judge:** `deepseek`
- **Model:** `deepseek-v4-1-flash-1017`
- **Judged at:** 2026-12-01 (post-run, applied to `eval/last-run.json` runAt `2026-12-01T14:34:13.452Z`, seed 101)
- **Scope:** every `case × strategy` slot present in `eval/last-run.json`, i.e. `spacy / smoke / decision-table`.
- **Source of truth:** the full transcript in `eval/judge/tasks/smoke.decision-table.md`, checked against
  `eval/cases/smoke/chat.md`, `eval/cases/smoke/expected.md`, and the defect classes in
  `docs/quality/failure-analysis-2026-12-01.md`.

`scores.json` itself holds only the machine contract (`{"<case>":{"<strategy>":{naturalness, correctness, note}}}`)
that `eval/apply-judge-scores.mjs` parses; judge identity and the per-turn reasoning live here so the merge
stays warning-free.

## Per-turn justification — smoke / decision-table

| Turn | Reply (abridged) | Naturalness | Correctness | Evidence |
| --- | --- | --- | --- | --- |
| 1 | "Got it, Andrei — I'll remember your interest in astronomy. Want to stay with astronomy or switch to something else?" | 5 | 7 | Name and astronomy acknowledged, no invention — but no warm greeting ("warmly" hint unmet) and it closes with a canned menu question. |
| 2 | "A related detail is that penguin eats fish, krill and squid. On the same thread, penguin cannot fly. Want to stay with penguin or switch to something else?" | 3 | 6 | "I also like penguins" is a preference statement, answered with an unprompted fact dump; astronomy context dropped (hint violation); the turn-1 closer repeats verbatim (D11 realization monotony, D2-adjacent); ungrammatical singular "penguin eats". |
| 3 | "No — even though penguin is a bird, penguin cannot fly (penguin can swim)." | 6 | 9 | Leads with the bare token, grounded (penguins cannot fly), one sentence, no invented detail. Awkward grammar and a parenthetical that repeats the clause. |
| 4 | "2 — Mars has 2 moons." | 7 | 9 | Bare answer token first, correct fact, one sentence. Slight redundancy, nothing wrong. |

## Aggregate

- **Naturalness 5/10** — turns 3-4 are fine; turn 2 is the drag (fact dump instead of preference uptake, verbatim
  repeated closer, grammar slip) and turn 1 is formulaic. The whole run has one realization template, matching
  defect class D11/D12 in the failure analysis.
- **Correctness 7/10** — every stated fact checks out (fish/krill/squid diet, cannot fly, can swim, 2 Mars moons),
  nothing invented, and final-answer discipline holds on both constrained turns (auto 2/2). It is not higher
  because turn 2 mishandles the user's stated preference/context, which the correctness definition covers.

## Direction vs. the strict checker

Strict auto checks pass 2/2 — the judge agrees: both constrained turns are correct. The judge is harsher overall
because the strict checker only looks at the two final tokens, while turns 1-2 are where the quality loss is.
No score here contradicts a machine check.

## Not judged

`eval/judge/tasks/smoke.guided-synthesis.md` is a stale task (runAt `2026-12-01T10:01:40.840Z`, seed 101) from an
earlier run; `guided-synthesis` has no slot in the current `last-run.json`, so scoring it would only produce a
"no result slot" warning. It was left untouched.
