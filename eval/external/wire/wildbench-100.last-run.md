# External conversation evaluation

Pool wildbench-100 · 100/100 conversations · 160 user turns · spacy · wire · spell off

Sample seed `ff0419964f46b060` · chat seed 101 · 2026-12-02T13:17:10.829Z. Replay with `node eval/external/run.mjs --pool wildbench-100 --percent 100 --sample-seed ff0419964f46b060 --seed 101 --strategy wire --nlu spacy`.

Measured at least one explicit requirement in **0/160 turns**. The other turns have no verifiable requirement in the local checker. The corpus has no general correctness score.

| Requirement | Passed | Scored | Unscored |
|---|---:|---:|---:|

Local naturalness proxy 3.14/10, fluency 7.21/10, coherence 0.19/10. Repetition 60/160, fluency anomalies 158/160.

| Observable response signal | Turns |
|---|---:|
| repeated_reply | 60 |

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

### Wire execution evidence

Wire turns 160/160. Outcomes unsupported 160. Selected replies 160/160. Attributed lineage 160/160.
Task results delivered on 0/160 measured wire turns. Delivery requires an answered route and a finding spoken in the reply. Unsupported fallback counts as a reply only.

| Stage | Runs | Inputs ready | Outputs attributed | Patch replay equal | Transfers | Receipts | Observations | Stalled | Stage status |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| lexical_admission | 160 | 160/160 | 160/160 | 160/160 | 350 | 160 | 0 | 0 | quiescent 160 |
| syntax_to_request | 160 | 160/160 | 160/160 | 160/160 | 2101 | 160 | 0 | 0 | quiescent 160 |
| request_to_plan | 160 | 160/160 | 160/160 | 160/160 | 0 | 160 | 0 | 0 | quiescent 160 |
| plan_to_invocation | 160 | 160/160 | 160/160 | 160/160 | 0 | 160 | 0 | 0 | quiescent 160 |
| invocation_to_result | 160 | n/a | n/a | 160/160 | n/a | n/a | 0 | 0 | quiescent 160 |
| result_to_reply | 160 | 160/160 | 160/160 | 160/160 | 480 | 160 | 0 | 0 | quiescent 160 |
| reply_to_session | 160 | 160/160 | 160/160 | 160/160 | 320 | 160 | 0 | 0 | quiescent 160 |

The ratios show passing checks over measured checks. The value n/a indicates no applicable observations. Transfers count recorded non-control input→result links. These measures describe execution and provenance.

### Answer checks by wire outcome

| Outcome | Check type | Passed / measured | Unscored |
|---|---|---:|---:|

Positive checks look for requested answer content or evidence. Negative checks look for forbidden content. Shape checks measure formatting or length. A passing check on an unsupported turn does not establish task delivery.

The compressed JSON includes the original user turns, delivered replies, source IDs, checks, and turn metrics. Source rubrics, where available, belong to the original dataset and are never supplied to the chat. Naturalness and topical similarity do not establish that a task was completed.
