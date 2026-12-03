# Native method assumptions ablation

The replay holds each typed A3 handoff fixed and compares ordinary native method instantiation with opt-in local preparation under a role preference. It reuses the frozen official native SOP and the separate IFEval transfer archive. Each turn is interpreted from its native wires and typed context. The runner applies the pre-migration A2 graph rules and the new typed-frame rules to the same event circuit and checks equality of every comparison tuple.

| Frozen cohort | Turns | A2 preferences retained in A3 | A4 method candidates | Assumed bindings | Candidates that changed from pending to assumed | Question candidates that stayed pending |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Official MT-Bench, ARC and IFEval | 480 | 2 | 130 | 2 | 1 | 1 |
| Separate IFEval transfer | 321 | 1 | 156 | 1 | 0 | 1 |
| **Total** | **801** | **3** | **286** | **3** | **1** | **2** |

All three preferences were identical before and after the A2 frame reference migration. The same three A4 bindings change from ambiguous to assumed. All alternatives remain available. Both questions retain their question-form blockers. The other 798 turns have byte-identical A4 circuits between arms. No method gained or lost eligible status, and every candidate retained `authority=none`. The counts measure propagation of the three previously reviewed A2 comparisons through a narrowly licensed preparation policy. They do not measure execution or plan quality.

The focused controls exercise direct dominance over three ports, incomparable and transitive-only preferences, conflicting pairs, cycles among losing alternatives, no preferences, legitimate human themes, negation and dependent scope, verification of payload or identity, alternate catalog families, typed address renaming and reordering, and forged sibling attachments. Contradictory ordering is tested at the general SOP order layer independently of whether A3 can admit such a pair from the current A2 evidence vocabulary.

Run from the repository root with the historical A2 commit available locally:

```sh
node --test libs/planning/eval/native-method-assumptions/controls.test.mjs
node libs/planning/eval/native-method-assumptions/run.mjs | diff -u libs/planning/eval/native-method-assumptions/receipt.json -
```

[Digest-bound receipt](receipt.json) · [Local-preparation policy](../../../../knowledge/stages/native-methods/assumption-policy.sop)
