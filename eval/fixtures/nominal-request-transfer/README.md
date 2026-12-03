# Nominal request transfer

Fifteen authored English turns were privately frozen before candidate review. Six request extractive summaries with exact sentence budgets, three request literal bullet lists, and six test recipient/source crossover, missing source, quoted language, a summary command occurring only in the body, an extra translation, or an additional word cap. The positive oracle uses exact source, selection or reshape evidence, tool receipts, and actual reply wording. A wrong selection from the right passage with the right count fails delivery. A control passes when it avoids a supplied-text transformation goal and execution. See [panel.mjs](panel.mjs) and [results.json](results.json).

Gold SHA-256 is `99f4836995aeda039a31780a2528b8ac91f0e1748c811ce509ae61cf2bfc378a`. The live baseline was captured once at `9e0ffa3`. The candidate changes source admission geometry for seven of these turns. Those seven were reread and eight reused, with all fifteen entries recording the same `v10-ka-c6-slim` weights SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae` and sibling reader checkout `7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. The final candidates replay against `08be69b` without any additional live reads. A prior selector case also needed a reread. Its remaining 14 entries retain their historical unknown reader fingerprints.

## Held-out results

| Replay | Exact source | Linked semantics | Goal | Tool | Public effect | Verified reply | Controls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 0/9 | 0/9 | 0/9 | 0/9 | 0/9 | 0/9 | 6/6 |
| Candidate with baseline reads | 0/9 | 0/9 | 0/9 | 0/9 | 0/9 | 0/9 | 6/6 |
| Candidate with selective refresh | 5/9 | 5/9 | 4/9 | 4/9 | 4/9 | 3/9 | 6/6 |

Each positive column requires all previous checks. The candidate delivered three of six summaries and zero of three literal bullet lists. Four source-backed summaries reached tool execution, each with exact sentence budget, one nominal-operation proof tied to the current passage, and three transformation receipts. The dative success carries the literal recipient `me`, source head `note` and count `one` in that proof. The `summary-report-shown` case returned the paint sentence instead of the predeclared tray-delivery sentence. Reader status was `ok` for every case. Eleven baseline reads and eight selectively refreshed candidate reads returned more than one syntax candidate. The scorer records this separately from accepted operation proofs.

Across all 15 cases, the semantics stage was empty in two cases before and after. Planning, refinement, tool lowering and tool execution each went from 15 empty outputs to 11. Result and realization stages emitted an output for every case, including fallbacks. Session export went from 15 to 11 empty outputs. The full stage inventory, individual span slices, receipts and exact transformative replies are in the saved report.

## Development panels

The previous relative-source, source-selector, and reshape gold appeared in earlier iterations. Verified delivery stayed at 4/10, 8/11, and 7/8 respectively, with all 13 controls preserved. Previous baseline reads reproduce the same row-level reports at the candidate. Selective refresh changes one prior selector positive, `selector-mentioned-in-source`, from unsupported to receipt-backed delivery of the wrong selection. This adds a source, goal, tool and public effect but still fails the prior strict reply oracle. The other 41 prior cases use their frozen reads and retain their verdicts. In the report, each development arm stores only the rows that changed from its corresponding complete baseline rows.

This small authored slice measures only the documented wording and task constraints. It supplies no population estimate or demonstration of general nominal bullet-list coverage.

## Reproduction

Run from the repository root with the normal `../soplang-nlu` checkout. The bundled reads work offline and need no BrainVSS checkpoint for replay.

```sh
fixture=eval/fixtures/nominal-request-transfer
node "$fixture/run.mjs"
node "$fixture/run.mjs" . "$fixture/brainvss.json"
node eval/fixtures/relative-source-transfer/run.mjs .
node eval/fixtures/source-selector-transfer/run.mjs . "$fixture/selector.candidate.brainvss.json"
node eval/fixtures/reshape-transfer/run.mjs . eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

For the baseline, create an archive under a directory with an adjacent symlink to the regular NLU checkout so the runtime's sibling import resolves. Use an unused local directory.

```sh
baseline=.cache/nominal-request-reproduction/sop-to-action
mkdir -p "$baseline"
git archive 9e0ffa3 | tar -x -C "$baseline"
ln -s "$(realpath ../soplang-nlu)" "$(dirname "$baseline")/soplang-nlu"
node "$fixture/run.mjs" "$baseline" "$fixture/brainvss.json"
node eval/fixtures/relative-source-transfer/run.mjs "$baseline"
node eval/fixtures/source-selector-transfer/run.mjs "$baseline"
node eval/fixtures/reshape-transfer/run.mjs "$baseline" eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

The source-selector runner with no snapshot argument uses its earlier snapshot for the fixed-syntax comparison. The optional live refresh below checks admission for all four panels and writes only panels with changed geometry under `.cache/nominal-request-transfer`. Pin the matching model directory using `SOP_NLU_BRAINVSS_MODEL` when regenerating. Frozen snapshots retain the fingerprints from their individual reads.

```sh
node "$fixture/refresh.mjs" "$baseline" .
```
