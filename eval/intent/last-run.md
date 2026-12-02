# Intent eval last run

Run: 2026-12-02T10:28:43.076Z | seed 101 | nlu: spacy | strategy: decision-table | structural checks, no LLM

## Scores per group

| Group | Pass | Total | Rate |
| --- | --- | --- | --- |
| corrections | 4 | 4 | 100% |
| greetings | 4 | 4 | 100% |
| instructions | 5 | 6 | 83% |
| knowledge | 7 | 7 | 100% |
| negatives | 7 | 8 | 88% |
| preferences | 11 | 11 | 100% |
| questions | 8 | 9 | 89% |
| rules | 5 | 5 | 100% |
| **total** | 51 | 54 | 94% |

## Failures

| Group | Turn | Utterance | Expected | Emitted | Note |
| --- | --- | --- | --- | --- | --- |
| instructions | 4 | List them as bullets. | instruct arg.style=bullets | outline, instruct, ask_question | unexpected outline,ask_question |
| negatives | 3 | Thanks! | none | thanks | expected none, got thanks |
| questions | 4 | Compare a lighthouse and a buoy. | ask_question arg.q_kind=compare_diff | compare, ask_question | unexpected compare |

## Legend

- `kind` must be emitted; `arg.key=value` pairs are a subset check on that intent's args.
- `none` passes with no `turn.intent` wire or with `smalltalk` only; any other kind fails.
- An unexpected non-smalltalk kind fails the turn (a spurious intent is a defect too).

