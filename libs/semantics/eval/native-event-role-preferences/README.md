# Native event role preference experiment

`projectNativeEventRolePreferences(event.circuit, { policy })` is an opt-in A2 projection over the typed circuit returned by `projectNativeEventFrames`. It appends advisory pairwise `sem.native_event_role_preference` wires and their cited policy data. It preserves every event, role, original port, and alternative. The first argument accepts a circuit or its wire array. The return value has `rolePreferences` and `circuit`. Pass an empty `policy` array to replay the same event circuit with no preferences. A supplied policy replaces the default declarations for that call.

The SOP policy maps a typed frame reference and role to a favored evidence class and an alternative evidence class. The shipped experiment declares a produced-content head class for the creation frame's theme. It compares a listed artifact-like head against a distinct first-person singular personal head with an explicit speaker anchor. Both must be directly owned complement ports for the same licensed event role. The comparison cites the speaker anchor, both ports, the role, and the policy and head-class declarations. Shared, tentative, detached, relation-governed, unresolved group, and possible-addressee ports do not supply that personal-head evidence. A possessive determiner contributes ownership evidence to its nominal and does not make that nominal a personal-head competitor. The comparison also leaves the native form and polarity intact.

[Circuit schema](../../../../knowledge/schema/semantic/native-event-role-preferences.sop) · [Graph rules](../../../../knowledge/stages/native-event-role-preferences/rules.sop) · [Default experimental policy](../../../../knowledge/stages/native-event-role-preferences/catalog.sop)

## Coverage

| Frozen native input pool | Turns | Event frames | Alternative roles | Declared roles with multiple direct ports | With an eligible speaker head | With a preference |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| MT-Bench | 160 | 17 | 0 | 0 | 0 | 0 |
| ARC-Challenge | 100 | 0 | 0 | 0 | 0 | 0 |
| IFEval | 220 | 123 | 6 | 5 | 4 | 2 |
| **Official total** | **480** | **140** | **6** | **5** | **4** | **2** |
| Separate IFEval transfer | 321 | 165 | 3 | 3 | 2 | 1 |

One of the six previously blind-reviewed event cases gained a preference. E05 gained a comparison for the requested slogan over the speaker head while retaining both theme alternatives and the interrogative form. The other five retained their previous A2 event circuits. This experiment did not revisit the earlier JSON format finding or commission new judgments for the three natural activations. Counts measure admissible comparisons under this policy. An artifact-like nominal can still name a person, and speaker heads can be legitimate themes. The policy assigns neither identity nor a winning interpretation. The results leave population plausibility and downstream utility unmeasured. [Earlier six-case review](../native-event-frames/README.md#blind-review) · [Digest-bound replay](receipt.json)

## Reproduce

From the repository root:

```sh
node --test libs/semantics/test/native-event-role-preferences.test.mjs
node libs/semantics/eval/native-event-role-preferences/run.mjs | diff -u libs/semantics/eval/native-event-role-preferences/receipt-typed-policy.json -
```

The runner reconstructs typed A2 circuits solely from the frozen native SOP input and typed A2 context, checks the existing event frame oracle, and verifies every added comparison independently against the typed role, nominal, anchor and policy. Synthetic controls cover reversibility, policy replacement, shared ownership, legitimate personal themes, possessive determiners, unanchored pronouns, and equally plausible artifact candidates. No A1 replay, source language input, answer, or execution authorization is involved. The default interpretation and event-frame projections remain unchanged.

## Independent paired review

A Sol reviewer saw the masked packet only, SHA-256 `3120d452557c7fbd3defd998930cf09ed4746635d4ff4df9e10bf924a3a1f749`. The advisory variant was preferred on all three naturally affected inputs (P2, P4, P6), including the transfer input. Both variants preserved the competing ports. On each of the three controls the reviewer assigned equal ratings. The human target of a retrieval request remained a supported theme. Both outputs were partial on the sole personal complement of a writing verb because an implicit written object and a recipient reading were also plausible. This panel evaluates a local pairwise preference and supplies no population estimate or evidence of task execution.

The historical receipt records the earlier string-key policy. The typed-frame receipt keeps the same coverage, and a paired replay verifies every comparison across both cohorts. [Typed-frame receipt](receipt-typed-policy.json) · [Paired migration check](../../../planning/eval/native-method-assumptions/README.md)
