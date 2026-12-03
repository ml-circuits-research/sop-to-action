# Contextual nominal preparation ablation

This gate applies native method instantiation with and without contextual preparation to the same typed A3 handoff. Both runs reconstruct A2 from frozen native SOP and its earlier frames. No original utterances or A1 replay are required.

| Cohort | Turns | Prior native syntax | Direct referential event ports | Sites with history | Contextual premises | Added pending candidates |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Natural dialogues, 631 conversations | 1,358 | 720 | 4 | 2 | 1 | 1 |
| Official MT-Bench, IFEval and ARC | 480 | 71 | 0 | 0 | 0 | 0 |

Both natural sites with history came from WildChat. One had two options in the latest frame and stayed open. The other gave the rewrite-input outline a scoped prior nominal and an explicit assumption. Its existing `dependent_scope_open` blocker kept the candidate pending. The other 1,837 turns produced identical circuits between the two arms. The opt-in run gained no eligible methods and all candidates retained `authority=none`. These counts measure how often this specific planning policy could carry forward a witness. The single natural activation gives no estimate of how often the latest option denotes the intended entity.

The gate reconstructs each premise's A2 references, verifies that the selected prior frame precedes the current one, checks that it contains both the original clause and nominal, and compares the full option inventory. Focused controls test older alternatives, same-frame ties, known local plus historical alternatives, empty sites and absent roles, questions, negation, dependent scope, forged archival ownership, incomplete inventories, reversed recency claims, and missing payload or identity proof.

```sh
node --test libs/planning/eval/native-method-context/controls.test.mjs
node libs/planning/eval/native-method-context/run.mjs | diff -u libs/planning/eval/native-method-context/receipt.json -
```

[Source-bound receipt](receipt.json) · [SOP policy](../../../../knowledge/stages/native-methods/context-policy.sop) · [Admission rules](../../../../knowledge/stages/native-methods/context-admission.sop)
