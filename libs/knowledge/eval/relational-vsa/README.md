# Directional relation signatures and hint modes

This read-only experiment reuses the existing [type-relation panel and trainer](../type-relation-support/README.md). It scores the same 80 masked-property subjects in four source-local cohorts: Wikidata instance and subclass, ConceptNet, and WordNet. Every held-out subject stays outside all training in its cohort. The predictor ranks an outgoing predicate for an anchored subject. There is no inferred object or asserted fact.

The typed arm binds type, outgoing predicate and incoming predicate separately. The relational-only arms remove both type features and the known-type gate. The cold-type arm also removes every training peer sharing any captured direct type with the target. A type-gated query in the cold-type setting cannot pass its known-type check. Incoming edges are role-bound separately, may inform ranking, and cannot become outgoing candidate properties merely by being visible on the incoming side. A hidden self-edge is excluded from both roles. The existing SQL and frequency baselines are in the linked panel report.

| VSA arm | Subjects with candidates / 80 | Hit@1 | Hit@3 | Hit@5 |
| --- | ---: | ---: | ---: | ---: |
| Typed, directional | 80 | 40 | 56 | 61 |
| Relational only, outgoing | 38 | 16 | 25 | 27 |
| Relational only, directional | 69 | 40 | 50 | 53 |
| Relational only, cold type | 69 | 23 | 36 | 37 |

The [SOP policy](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/relational-hint-mode/policy.sop) defines source scope, mode use, calibration sampling and accepted validation error. One score threshold per cohort, arm and mode is fitted on 26 deterministically reserved subjects. Tied scores are admitted or withheld together. Three calibration acceptances are required. The evaluation below uses the other 54 subjects.

| VSA arm | Strict emitted / recovered / unverified | Exploratory emitted / recovered / unverified | Strict / exploratory live unverified |
| --- | ---: | ---: | ---: |
| Typed, directional | 20 / 17 / 3 | 27 / 19 / 8 | 21 / 25 |
| Relational only, outgoing | 0 / 0 / 0 | 22 / 10 / 12 | 0 / 31 |
| Relational only, directional | 18 / 17 / 1 | 40 / 26 / 14 | 18 / 43 |
| Relational only, cold type | 11 / 11 / 0 | 24 / 12 / 12 | 10 / 32 |

Each mode proposes at most one predicate per subject. Strict mode labels it as a verification priority. Exploratory mode labels it as a hypothetical analogy. Both carry the bound source release and one training assertion, with a bounded set of input witnesses in their original roles. Strict mode's score threshold is not a verification result. The live control reveals every observed outgoing predicate, suppresses them all, and measures remaining suggestions absent from this snapshot. Those live suggestions are unverified opportunities. Snapshot absence does not disprove the relationship. Calibration on artificial masking did not eliminate unverified live suggestions.

Local median rank-plus-policy query times across the cohorts ranged from 0.056 to 0.794 ms in strict mode and 0.056 to 0.747 ms in exploratory mode, including witness construction for emitted masked-panel hints. These query times exclude profile loading, training and source verification. The per-cohort warm prototype arrays ranged from 6 to 136 KiB, excluding the role-vector cache and index metadata. Cold-type evaluation creates a separate cohort index per held-out type set. It used 9–24 indexes per cohort and took 66–2,037 ms to train in the timed run. The [receipt](receipt.json) records prototype and role-vector cache sizes and source-bound examples. Timing is opt-in so the receipt remains reproducible.

The experiment measures recovery and verification workload on this source-bound panel. Directional context recovered 25 more held-out predicates at rank three than outgoing-only context after type ablation. The cold-type arm retained some retrieval quality without shared direct type anchors. It does not establish meaningful analogy outside the panel.

```sh
node --test libs/knowledge/test/relational-vsa-modes.test.mjs
node libs/knowledge/eval/type-relation-support/run.mjs --modes | diff -u libs/knowledge/eval/relational-vsa/receipt.json -
node libs/knowledge/eval/type-relation-support/run.mjs --modes --timings
```
