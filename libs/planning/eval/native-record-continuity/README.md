# Native record projection through A6

The paired replay compares plain typed A2 with the same A2 circuit augmented by `projectNativeRecordEvidence`. It uses frozen native circuits and the pinned v1 browser SQLite knowledge snapshot. The natural corpus uses the installed history window and earlier native user wires. The official corpus uses its captured per-case context.

| Captured cohort | Turns | Turns with scope | A2 unresolved record proofs retained through A4 | Refined A4 obligations, baseline → augmented | A5 invocations, baseline → augmented | A6 results, baseline → augmented |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Natural dialogue, 631 conversations | 1,358 | 19 | 35 | 0 → 14 | 0 → 14 | 0 → 34 |
| Official MT-Bench, IFEval, and ARC | 480 | 1 | 4 | 0 → 1 | 0 → 1 | 0 → 4 |

Nine natural receipts found no match and one exceeded the record budget. The over-budget request shares an obligation with one matched record. A4 retains that record and leaves the refinement pending with its budget witness. Every projected value preserves its source, source ID, original record and scoped proof refs with unresolved relevance. The 38 results are unresolved candidates. The replay does not assess answer accuracy. Neither corpus supplied an earlier nominal witness under the A2 record policy. A separate control provides one.

The controls start with typed input and independently check A4 refinement, A5 lowering, and A6 execution and admission. They cover changed labels and sources, alternate SOP lookup policy, both admitted record relations, one match beside a no-match, missing and budget-exhausted receipts, multiple senses with identical values, and two sibling goals. They reject crossed scopes, destinations, receipts, and proof refs and accept equivalent renamed and reordered circuits.

```sh
node --test libs/planning/eval/native-record-continuity/controls.test.mjs
node libs/planning/eval/native-record-continuity/run.mjs | diff -u libs/planning/eval/native-record-continuity/receipt.json -
npm run review:sop
```

The SOP review traced ownership from A3 through the record-step rule, the A5 signature and port bindings, and A6's field projection. JavaScript validates wire shape, address ownership, binding multiplicity, and exact copies of the fields declared by the operation. The A2 catalog currently licenses `description` and `kind_definition`. The A4–A6 projection copies either through its typed record field. [Source-bound counts](receipt.json)
