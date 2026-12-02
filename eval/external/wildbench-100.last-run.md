# External conversation evaluation

Pool wildbench-100 · 100/100 conversations · 160 user turns · spacy · ensemble

Sample seed `panel-v1` · chat seed 101 · 2026-12-02T12:04:41.898Z. Replay with `node eval/external/run.mjs --pool wildbench-100 --percent 100 --sample-seed panel-v1 --seed 101 --strategy ensemble --nlu spacy`.

Measured at least one explicit requirement in **0/160 turns**. The other turns have no verifiable requirement in the local checker. The corpus has no general correctness score.

| Requirement | Passed | Scored | Unscored |
|---|---:|---:|---:|

Local naturalness proxy 7.5/10, fluency 6.54/10, coherence 8.46/10. Repetition 0/160, fluency anomalies 5/160.

| Observable response signal | Turns |
|---|---:|
| abstention | 10 |

| Source category | Conversations | Turns | Turns with a scored requirement |
|---|---:|---:|---:|
| Advice seeking | 3 | 4 | 0 |
| Brainstorming | 7 | 11 | 0 |
| Coding & Debugging | 3 | 5 | 0 |
| Creative Writing | 13 | 16 | 0 |
| Data Analysis | 1 | 2 | 0 |
| Editing | 5 | 8 | 0 |
| Information seeking | 26 | 43 | 0 |
| Math | 15 | 26 | 0 |
| Planning | 12 | 19 | 0 |
| Reasoning | 11 | 18 | 0 |
| Role playing | 4 | 8 | 0 |

The compressed JSON includes the original user turns, delivered replies, source IDs, checks, and turn metrics. Source rubrics, where available, belong to the original dataset and are never supplied to the chat. Naturalness and topical similarity do not establish that a task was completed.
