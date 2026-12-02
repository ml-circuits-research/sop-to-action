# External conversation evaluation

Pool wildchat-1m · 200/20000 conversations · 341 user turns · spacy · wire · spell off

Sample seed `d143ec0ff2fd2d18` · chat seed 101 · 2026-12-02T13:06:44.394Z. Replay with `node eval/external/run.mjs --pool wildchat-1m --percent 1 --sample-seed d143ec0ff2fd2d18 --seed 101 --strategy wire --nlu spacy`.

Measured at least one explicit requirement in **1/341 turns**. The other turns have no verifiable requirement in the local checker. The corpus has no general correctness score.

| Requirement | Passed | Scored | Unscored |
|---|---:|---:|---:|
| line_count | 0 | 1 | 0 |

Local naturalness proxy 3.05/10, fluency 7.21/10, coherence 0.12/10. Repetition 141/341, fluency anomalies 340/341.

| Observable response signal | Turns |
|---|---:|
| repeated_reply | 141 |

| Source category | Conversations | Turns | Turns with a scored requirement |
|---|---:|---:|---:|
| arithmetic-logic | 15 | 25 | 0 |
| conversation | 21 | 37 | 0 |
| creative-writing | 21 | 32 | 1 |
| factual-question | 22 | 35 | 0 |
| language | 20 | 36 | 0 |
| other | 22 | 39 | 0 |
| practical-advice | 21 | 34 | 0 |
| software | 21 | 38 | 0 |
| text-revision | 16 | 29 | 0 |
| writing | 21 | 36 | 0 |

### Wire execution evidence

Wire turns 341/341. Outcomes answered 1, unsupported 340. Selected replies 341/341. Attributed lineage 341/341.
Task results delivered on 1/341 measured wire turns. Delivery requires an answered route and a finding spoken in the reply. Unsupported fallback counts as a reply only.

| Stage | Runs | Inputs ready | Outputs attributed | Patch replay equal | Transfers | Receipts | Observations | Stalled | Stage status |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| lexical_admission | 341 | 341/341 | 341/341 | 341/341 | 750 | 341 | 0 | 0 | quiescent 341 |
| syntax_to_request | 341 | 341/341 | 28/28 | 341/341 | 68 | 341 | 0 | 0 | quiescent 341 |
| request_to_plan | 341 | 341/341 | 341/341 | 341/341 | 14 | 341 | 0 | 0 | quiescent 341 |
| plan_to_invocation | 341 | 341/341 | 341/341 | 341/341 | 0 | 341 | 0 | 0 | quiescent 341 |
| invocation_to_result | 341 | 1/1 | 1/1 | 341/341 | 9 | 1 | 0 | 0 | quiescent 341 |
| result_to_reply | 341 | 341/341 | 341/341 | 341/341 | 693 | 341 | 0 | 0 | quiescent 341 |
| reply_to_session | 341 | 341/341 | 341/341 | 341/341 | 689 | 341 | 0 | 0 | quiescent 341 |

The ratios show passing checks over measured checks. The value n/a indicates no applicable observations. Transfers count recorded non-control input→result links. These measures describe execution and provenance.

### Answer checks by wire outcome

| Outcome | Check type | Passed / measured | Unscored |
|---|---|---:|---:|
| unsupported | shape | 0/1 | 0 |

Positive checks look for requested answer content or evidence. Negative checks look for forbidden content. Shape checks measure formatting or length. A passing check on an unsupported turn does not establish task delivery.

The compressed JSON includes the original user turns, delivered replies, source IDs, checks, and turn metrics. Source rubrics, where available, belong to the original dataset and are never supplied to the chat. Naturalness and topical similarity do not establish that a task was completed.
