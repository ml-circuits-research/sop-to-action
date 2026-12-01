# Intent eval last run

Run: 2026-12-01T09:51:46.793Z | seed 101 | nlu: spacy | strategy: decision-table | structural checks, no LLM

## Scores per group

| Group | Pass | Total | Rate |
| --- | --- | --- | --- |
| corrections | 4 | 4 | 100% |
| greetings | 4 | 4 | 100% |
| instructions | 6 | 6 | 100% |
| knowledge | 7 | 7 | 100% |
| negatives | 8 | 8 | 100% |
| preferences | 7 | 7 | 100% |
| questions | 9 | 9 | 100% |
| rules | 5 | 5 | 100% |
| **total** | 50 | 50 | 100% |

## Failures

None — every golden expectation matched the emitted turn.intent wires.

## Legend

- `kind` must be emitted; `arg.key=value` pairs are a subset check on that intent's args.
- `none` passes with no `turn.intent` wire or with `smalltalk` only; any other kind fails.
- An unexpected non-smalltalk kind fails the turn (a spurious intent is a defect too).

