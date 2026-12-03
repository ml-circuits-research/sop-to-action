# Output role transfer

This independently authored English panel was frozen before candidate review. Eight turns request full-source bullet lists with an exact count and original wording. Two request exact-budget extractive summaries. Six controls place the count on the source or recipient, mention a transformation only inside the input passage, or add a conflicting or unsupported language, simplification, or word-count requirement. The gold requires the exact current passage and literal reply. Bullet outputs must retain every occurrence in order, including repeated sentences, punctuation, Unicode and numbers. A control passes when no supplied transformation goal or tool execution is observed.

| Held-out arm | Exact source | Linked semantics | Goal | Tool | Public effect | Verified reply | Controls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 4/10 | 2/10 | 2/10 | 2/10 | 2/10 | 2/10 | 6/6 |
| Candidate `4361cb2` with baseline reads | 4/10 | 2/10 | 2/10 | 2/10 | 2/10 | 2/10 | 6/6 |
| Candidate with selective refresh | 5/10 | 2/10 | 2/10 | 2/10 | 2/10 | 2/10 | 6/6 |

Positive columns are cumulative. All arms delivered one of eight bullet lists and one of two summaries. The underlying reshape tool produced all eight bullet lists exactly, with ordered occurrence offsets, when called with a valid typed invocation at both revisions. The tool arm holds the source, unit, result layout, and requested count fixed.

## Where exact-source cases stop

| Fresh positive with an exact passage | Observed boundary |
| --- | --- |
| `verbal-tail-count-first` | Verified three bullets in original order, including both identical occurrences and the decimal. |
| `nominal-summary-external` | Verified the two selected sentences and exact sentence budget. |
| `nominal-tail-count-first` | Newly admitted. The reader represents the count and wording requirements as a coordination of two nominals under the artifact's `with` relation. The supplied directive shape rejects this graph before linking semantics to the passage. |
| `verbal-inline-count` | The reader coordinates the main clause with the `preserving` clause. The supplied directive shape rejects this graph before it can reach the output roles. |
| `nominal-detached-clause` | Literal `two`, `item`, and `bullet` spans produce a quantity witness. The reader coordinates the main clause with the negated wording clause. The supplied directive shape rejects this graph before the nominal operation can join the passage. |

Both imperative and modal directive shape rules currently exclude any coordination witness. The three losses are therefore observed at the shared directive tuple, before the candidate can distinguish local noun coordination from an extra independent operation. The residual checker emitted zero residuals on this panel. The three incomplete exact-source requests lacked a validated reshape frame, so empty residuals cannot establish that their extra roles were discharged. The summary with the additional word cap supplied a source and nominal operation and stayed outside transformation planning.

All 16 reader statuses were `ok`, including 12 multi-candidate reads in each arm. Stage emptiness stayed constant. Semantics was empty in 1/16, planning through tool execution in 14/16, and session export in 15/16. Result and realization emitted on all 16 turns, including fallbacks.

## Development panels

| Previously used panel | Baseline | Candidate with baseline reads | Candidate with selective refresh | Controls |
| --- | ---: | ---: | ---: | ---: |
| Quantity | 4/10 | 4/10 | 4/10 | 6/6 |
| Nominal request | 7/9 | 7/9 | 7/9 | 6/6 |
| Relative source | 4/10 | 4/10 | 4/10 | 4/4 |
| Source selector | 8/11 | 8/11 | 8/11 | 4/4 |
| Reshape | 7/8 | 7/8 | 7/8 | 5/5 |

No prior delivery pass was lost. Selective quantity refresh adds one exact passage without linked semantics. A separate prior quantity request now hits the terminal-period admission quarantine and is reader-unscored. It was already a delivery miss and remains in the denominator. The last four development panels are identical at the row level. The report records complete baseline rows and only changed rows for the two development candidate arms. These authored panels measure the included constructions.

## Reproduction

Gold digest is `fb0debcf1a94c36a549f475f473de1307b098c2c9aa9f73bfdab8ac6050921ca`. Baseline `0c51917` used one live capture at reader runtime `7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. The checkpoint was `v10-ka-c6-slim`, weights SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`. Selective refresh reread one fresh case and two prior quantity cases. The remaining 86 records were reused with their existing per-read provenance. The fresh parse digests are `ca1e792bcdf77c0699018ae31b0a678cfe668013cb9ee6a95934b51e6924e167` at baseline and `79258505b88e0bddaee682b85100010960e914c4ddd37484c19ae817f061bba6` after refresh.

The exact per-case stage outputs, source-linked verdicts, quantity evidence, transformation receipts and replies are in [results.json](results.json). Run from the repository root with the normal adjacent `soplang-nlu` checkout. The bundled syntax makes these replays offline.

```sh
fixture=eval/fixtures/output-role-transfer
node "$fixture/run.mjs"
node "$fixture/run.mjs" . "$fixture/brainvss.json"
node "$fixture/tool-ceiling.mjs"
node eval/fixtures/quantity-request-transfer/run.mjs . "$fixture/quantity.candidate.brainvss.json"
node eval/fixtures/nominal-request-transfer/run.mjs . eval/fixtures/quantity-request-transfer/nominal.candidate.brainvss.json
node eval/fixtures/relative-source-transfer/run.mjs .
node eval/fixtures/source-selector-transfer/run.mjs . eval/fixtures/nominal-request-transfer/selector.candidate.brainvss.json
node eval/fixtures/reshape-transfer/run.mjs . eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

For the baseline, use an unused archive directory. The adjacent symlink resolves the normal NLU sibling import. Pass the archived runtime to the development commands with their existing snapshots. For the quantity fixed-reader and baseline arms, omit the snapshot argument to use the prior quantity bundle.

```sh
baseline=.cache/output-role-reproduction/sop-to-action
mkdir -p "$baseline"
git archive 0c51917 | tar -x -C "$baseline"
ln -s "$(realpath ../soplang-nlu)" "$(dirname "$baseline")/soplang-nlu"
node "$fixture/run.mjs" "$baseline" "$fixture/brainvss.json"
node "$fixture/tool-ceiling.mjs" "$baseline"
```

The optional `node "$fixture/refresh.mjs" "$baseline" .` writes only changed-admission snapshots under `.cache/output-role-transfer`. Set `SOP_NLU_BRAINVSS_MODEL` to the matching installed model directory for that live run.
