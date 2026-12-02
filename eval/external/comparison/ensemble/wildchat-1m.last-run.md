# External conversation evaluation

Pool wildchat-1m · 200/20000 conversations · 347 user turns · spacy · ensemble · spell hybrid

Sample seed `ff0419964f46b060` · chat seed 101 · 2026-12-02T12:28:23.408Z. Replay with `node eval/external/run.mjs --pool wildchat-1m --percent 1 --sample-seed ff0419964f46b060 --seed 101 --strategy ensemble --nlu spacy`.

Measured at least one explicit requirement in **1/347 turns**. The other turns have no verifiable requirement in the local checker. The corpus has no general correctness score.

| Requirement | Passed | Scored | Unscored |
|---|---:|---:|---:|
| bullet_list | 0 | 1 | 0 |
| list_item_count | 0 | 0 | 2 |

Local naturalness proxy 7.71/10, fluency 6.68/10, coherence 8.78/10. Repetition 4/347, fluency anomalies 0/347.

| Observable response signal | Turns |
|---|---:|
| abstention | 25 |
| repeated_reply | 3 |

| Source category | Conversations | Turns | Turns with a scored requirement |
|---|---:|---:|---:|
| arithmetic-logic | 15 | 27 | 0 |
| conversation | 21 | 35 | 0 |
| creative-writing | 21 | 33 | 0 |
| factual-question | 22 | 42 | 1 |
| language | 20 | 34 | 0 |
| other | 22 | 35 | 0 |
| practical-advice | 21 | 39 | 0 |
| software | 21 | 36 | 0 |
| text-revision | 16 | 29 | 0 |
| writing | 21 | 37 | 0 |

The compressed JSON includes the original user turns, delivered replies, source IDs, checks, and turn metrics. Source rubrics, where available, belong to the original dataset and are never supplied to the chat. Naturalness and topical similarity do not establish that a task was completed.
