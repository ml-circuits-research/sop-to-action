# Native record evidence through A3 and A4

The replay compares plain typed A2 with the same A2 circuit augmented by `projectNativeRecordEvidence`. It reads only the frozen native circuits and the exact v1 browser knowledge snapshot. The natural corpus uses the installed history window and earlier native user wires. The official corpus uses its captured per-case context.

| Captured cohort | Turns | Record scope turns | Requests and receipts | Receipts with one record | Receipts with multiple records | Unresolved record observations | Retained through A4 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Natural dialogue, 631 conversations | 1,358 | 19 | 34 | 18 | 6 | 35 | 35 |
| Official MT-Bench, IFEval, and ARC | 480 | 1 | 2 | 1 | 1 | 4 | 4 |

Nine natural receipts found no match and one exceeded the record budget. Across both corpora, 16 turns produced observations. Each of the 39 observations stayed reachable from its own A3 obligation and survived A4 unchanged with unresolved relevance. A4 receipts, refinements, and read steps matched the unaugmented arm on every turn. The natural and official sets supplied no historical lookup requests under this A2 policy. The focused historical control separately demonstrates an admitted earlier nominal witness and rejects substitution by a current or foreign nominal.

The focused tests also check that sibling goals retain separate lookup receipts, equivalent scoped lookups may share their actual record, and a unique hit and multiple senses both stay unresolved. They exercise missing and over-budget receipts, wrong labels and source identity, sibling forgery, rotated wire addresses, a data-only lookup policy change, and composed turns with event and record evidence on different obligations. The validator uses the existing A2 demand and receipt rules to confirm the structural provenance. It does not call the store during A3 or A4.

```sh
node --test libs/planning/eval/native-record-continuity/controls.test.mjs
node libs/planning/eval/native-record-continuity/run.mjs | diff -u libs/planning/eval/native-record-continuity/receipt.json -
npm run review:sop
```

The manual SOP policy review traced the current entry point through the A2 rules, A3 attachment and receipt checks, and A4 admission. JavaScript compares typed wire shapes, addresses, normalized lookup values, provenance, and budgets. The linguistic and relevance decisions are supplied by the existing SOP declarations and rules. [Source-bound counts](receipt.json) · [A3 schema](../../../../knowledge/schema/planning/goal-preservation.sop)
