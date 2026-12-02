# Source-selector transfer

The 15 authored turns were held out until the production candidate was frozen. They cover source references in extraction, register and contraction editing, shortening, bullet formatting, and numbered-list reshaping. The source and expected reply were annotated from the request before looking at the candidate. Four controls test negation, quoted instructions, missing source, and repeated mentions of a selector phrase. A focused regression supplies identical text inside the directive and at the selected tail. Only the tail's UTF-16 range can satisfy the source check.

The oracle records exact source admission, source-linked semantic output, the requested kind of plan, passage-consuming tool execution, a receipt-backed public effect, and complete delivery. A completed reply must preserve the required exact facts and wording. Bounded summaries must carry their exact sentence budget in the extraction selection. Reshaping must link each output unit to its exact source span and preserve count and order. An unchanged edit or an output with missing evidence cannot earn completion credit.

## Results

| Fresh held-out positives, cumulative boundary | Baseline `7adf3fc` | Candidate `2457a28`, baseline reads | Candidate, selective refresh |
| --- | ---: | ---: | ---: |
| Exact source admitted | 9/11 | 9/11 | 10/11 |
| Source-linked semantic output | 9/11 | 9/11 | 10/11 |
| Source-linked matching plan | 1/11 | 5/11 | 5/11 |
| Source-linked tool execution | 1/11 | 5/11 | 5/11 |
| Receipt-backed public effect | 1/11 | 4/11 | 4/11 |
| Complete verified reply | 1/11 | 4/11 | 4/11 |

The candidate adds one exact-budget summary and two reshapes. The fifth executed plan returns an unchanged register edit and receives no delivery credit. Five requests with a source-linked semantic witness still stop before a plan. One request still lacks exact source admission. All four controls pass on both sides, including a negated request that admits a passage without transforming it. All fresh reader responses were scored.

The prior panels retain their original gold and scorers. The prior 13-case [reshape panel](../reshape-transfer/README.md) advances from 1/8 to 6/8 verified positives on fixed reads and reaches 7/8 after selective refresh. All five controls pass in each arm. The prior 15-case [source-role panel](../source-roles-transfer/README.md) advances from 1/10 to 6/10 scored positives on its unchanged reads, with three of three scored controls on both sides. One positive and one control in that panel remain reader-unscored. No previously passing request loses verified delivery. [Exact per-case verdicts, stage output types, and read digests](results.json).

BrainVSS recorded the fresh baseline in an isolated archive before candidate evaluation. The candidate reread only cases whose admission projection changed. It refreshed one of 15 fresh turns, three of 13 prior reshape turns, and zero of 15 prior source-role turns. The source-role panel reuses its original bundled snapshot. All gold and parse digests are recorded in the report.

The adjacent reader's installation log records a switch from `v9-ka-c5-slim` to `v10-ka-c6-slim` at `9d1107c`, timestamped 00:50:23 CET on December 3, 2026. The fresh baseline snapshot was saved at 00:49:09, the prior reshape snapshot at 00:44:26, and both selective refreshes at 00:52. These times suggest the earlier reads used c5 and the rereads used c6. The captures contain no model checksum to certify that assignment. The fixed-reader replays load the original syntax, reader status, candidate count, and admission fields, isolating the rule comparison from live model inference.

All three new held-out deliveries use unchanged read entries. The only refreshed held-out entry changes the SOP read, candidate count, and admission record. It adds exact source admission and source-linked semantics while remaining unsupported at planning. On the prior reshape panel, the extra verified delivery for `survey-bullets` depends on a refreshed entry that changes both syntax and admission. That extra delivery may reflect the reader upgrade as well as the admission change.

| Refreshed case | Baseline status | Candidate on baseline read | Candidate on refreshed read |
| --- | --- | --- | --- |
| `three-sentences-follow` | `unsupported` | `unsupported` | `unsupported` |
| `survey-bullets` | `unsupported` | `unsupported` | `reshape_found` |
| `quoted-crlf-bullets` | `unsupported` | `unsupported` | `reshape_unsupported` |
| `wrong-count` | `unsupported` | `unsupported` | `reshape_count_mismatch` |

## Replay

Run from the repository root with the standard adjacent `soplang-nlu` checkout. Bundled snapshots supply the reader inputs offline.

```sh
node --test eval/fixtures/source-selector-transfer/oracle.test.mjs
node eval/fixtures/source-selector-transfer/run.mjs
node eval/fixtures/source-selector-transfer/run.mjs . eval/fixtures/source-selector-transfer/brainvss.json
node eval/fixtures/reshape-transfer/run.mjs
node eval/fixtures/reshape-transfer/run.mjs . eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
node eval/fixtures/source-roles-transfer/run.mjs
```

The following reproduces all baseline reports from a repository-local archive.

```sh
mkdir -p .cache/source-selector-transfer/archive/sop-to-action
git archive 7adf3fc | tar -x -C .cache/source-selector-transfer/archive/sop-to-action
ln -s "$(realpath ../soplang-nlu)" .cache/source-selector-transfer/archive/soplang-nlu
node eval/fixtures/source-selector-transfer/run.mjs .cache/source-selector-transfer/archive/sop-to-action eval/fixtures/source-selector-transfer/brainvss.json
node eval/fixtures/reshape-transfer/run.mjs .cache/source-selector-transfer/archive/sop-to-action
node eval/fixtures/source-roles-transfer/run.mjs .cache/source-selector-transfer/archive/sop-to-action
```

The optional `capture.mjs` and `refresh.mjs` write reader data into the ignored cache. Preserve the bundled snapshots for paired comparisons.
