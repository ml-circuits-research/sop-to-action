# External conversation evaluation

Pool wildchat-1m · 200/20000 conversations · 347 user turns · spacy · wire · spell off

Sample seed `ff0419964f46b060` · chat seed 101 · 2026-12-02T12:38:50.176Z. Replay with `node eval/external/run.mjs --pool wildchat-1m --percent 1 --sample-seed ff0419964f46b060 --seed 101 --strategy wire --nlu spacy`.

Measured at least one explicit requirement in **1/347 turns**. The other turns have no verifiable requirement in the local checker. The corpus has no general correctness score.

| Requirement | Passed | Scored | Unscored |
|---|---:|---:|---:|
| bullet_list | 0 | 1 | 0 |
| list_item_count | 0 | 0 | 2 |

Local naturalness proxy 3.1/10, fluency 7.2/10, coherence 0.24/10. Repetition 145/347, fluency anomalies 341/347.

| Observable response signal | Turns |
|---|---:|
| repeated_reply | 145 |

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

### Wire execution evidence

Wire turns 347/347. Outcomes answered 1, missing_knowledge 2, unsupported 344. Selected replies 347/347. Attributed lineage 347/347.
Task results delivered on 1/347 measured wire turns. Delivery requires an answered route and a finding spoken in the reply. Unsupported fallback counts as a reply only.

| Stage | Runs | Inputs ready | Outputs attributed | Patch replay equal | Transfers | Receipts | Observations | Stalled | Stage status |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| lexical_admission | 347 | 347/347 | 347/347 | 347/347 | 762 | 347 | 0 | 0 | quiescent 347 |
| syntax_to_request | 347 | 347/347 | 34/34 | 347/347 | 95 | 347 | 0 | 0 | quiescent 347 |
| request_to_plan | 347 | 347/347 | 347/347 | 347/347 | 42 | 347 | 0 | 0 | quiescent 347 |
| plan_to_invocation | 347 | 347/347 | 347/347 | 347/347 | 40 | 347 | 0 | 0 | quiescent 347 |
| invocation_to_result | 347 | 3/3 | 3/3 | 347/347 | 35 | 5 | 0 | 0 | quiescent 347 |
| result_to_reply | 347 | 347/347 | 347/347 | 347/347 | 727 | 347 | 0 | 0 | quiescent 347 |
| reply_to_session | 347 | 347/347 | 347/347 | 347/347 | 707 | 347 | 0 | 0 | quiescent 347 |

The ratios show passing checks over measured checks. The value n/a indicates no applicable observations. Transfers count recorded non-control input→result links. These measures describe execution and provenance.

### Answer checks by wire outcome

| Outcome | Check type | Passed / measured | Unscored |
|---|---|---:|---:|
| unsupported | shape | 0/1 | 2 |

Positive checks look for requested answer content or evidence. Negative checks look for forbidden content. Shape checks measure formatting or length. A passing check on an unsupported turn does not establish task delivery.

Optional blind review: 2 cases in blind-review.e7a4f88d6f3b.md. The selection is recorded in the run data. No review was performed by the runner.

The compressed JSON includes the original user turns, delivered replies, source IDs, checks, and turn metrics. Source rubrics, where available, belong to the original dataset and are never supplied to the chat. Naturalness and topical similarity do not establish that a task was completed.
