# Quantity and result descriptor transfer

This privately frozen, authored panel has sixteen English turns. Six request a complete bullet list with exact count and original wording. Four request an extractive summary with an exact sentence count. Six controls test counts attached to a recipient or source rather than an output, an unsupported format combined with translation, an unavailable third-party source, a transformation mentioned only inside the source, or an additional word cap. The benchmark treats the wrong-owner counts as insufficient evidence for an exact-count transformation. The panel does not measure an uncounted bullet method.

A positive requires the exact current passage, linked semantics, the expected goal, tool execution, and a receipt-backed public effect with the exact predeclared contents and budget. Bullet lists must preserve every occurrence in order, including duplicated sentences, punctuation, numbers and Unicode. The result includes the actual transformation reply and source, count, unit, and descriptor span evidence when present. A control passes if the turn avoids a supplied transformation route. Gold and checkable outcomes are in [panel.mjs](panel.mjs) and [results.json](results.json).

| Fresh arm | Exact source | Linked semantics | Goal | Tool | Public effect | Verified reply | Controls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline `f3615d0` | 4/10 | 4/10 | 3/10 | 3/10 | 3/10 | 3/10 | 6/6 |
| Candidate `ef0f671` with baseline reads | 4/10 | 4/10 | 3/10 | 3/10 | 3/10 | 3/10 | 6/6 |
| Candidate with selective refresh | 7/10 | 7/10 | 4/10 | 4/10 | 4/10 | 4/10 | 6/6 |

Positive columns are cumulative. Verified summaries stayed at 3/4. Exact bullet delivery went from 0/6 to 1/6. Three bullet requests gained an exact passage and literal quantity and descriptor evidence. Two stopped before goal emission. The delivered request rendered both original lines, preserving a toolbox emoji, the accented spelling and the numeral. Three external or bare count forms remained outside passage admission. The isolated reshape primitive delivered all six frozen bullet inputs at both revisions, with exact UTF-16 occurrence offsets and exact bullet text on the guaranteed typed invocation.

All sixteen turns had an `ok` reader status. The number with multiple syntax candidates fell from eleven to ten. Planning, refinement, lowering and tool execution each had 13 empty outputs at baseline and 12 after refresh. Semantics stayed at one empty output. Result and realization emitted on all sixteen turns, including fallbacks. Session export stayed at 13 empty outputs.

## Previously used panels

| Development panel | Baseline | Candidate with baseline reads | Candidate with selective refresh | Controls |
| --- | ---: | ---: | ---: | ---: |
| Nominal request | 3/9 | 4/9 | 7/9 | 6/6 |
| Relative source | 4/10 | 4/10 | 4/10 | 4/4 |
| Source selector | 8/11 | 8/11 | 8/11 | 4/4 |
| Reshape | 7/8 | 7/8 | 7/8 | 5/5 |

The prior nominal panel gains one delivered summary with fixed reads and three delivered bullet lists after reread, including the list with repeated wording. The other three panels have identical row-level results. The saved development arms show the baseline rows and changed rows for each candidate arm. These previously used panels are separate from the fresh holdout.

The authored panel measures these specific English constructions. Its size and selection do not support a population-level coverage estimate.

## Reproduction

The fresh gold digest is `6ca0dfd8131c6e368360609b70e52eaa669ff74a6e9651845f353b9c704cd667`. The baseline reader digest is `e1adc7c20ef17ce1203d74f954d996d253c8bce182d7e5f9cd18b6b3c2582d2d`. Selective refresh reread only three fresh cases and three development nominal cases whose admission changed. All sixteen fresh baseline and candidate entries and all fifteen development nominal candidate entries carry `v10-ka-c6-slim` and weights SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`. The sibling reader runtime revision was `7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. The other development panels reuse their earlier bundles and existing provenance.

Run from the repository root with the normal `../soplang-nlu` checkout. These replays use bundled syntax and need no live BrainVSS checkpoint.

```sh
fixture=eval/fixtures/quantity-request-transfer
node "$fixture/run.mjs"
node "$fixture/run.mjs" . "$fixture/brainvss.json"
node "$fixture/tool-ceiling.mjs"
node eval/fixtures/nominal-request-transfer/run.mjs .
node eval/fixtures/nominal-request-transfer/run.mjs . "$fixture/nominal.candidate.brainvss.json"
node eval/fixtures/relative-source-transfer/run.mjs .
node eval/fixtures/source-selector-transfer/run.mjs . eval/fixtures/nominal-request-transfer/selector.candidate.brainvss.json
node eval/fixtures/reshape-transfer/run.mjs . eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

Use an unused local directory for the baseline archive. Its adjacent NLU symlink resolves the normal sibling import. For a development baseline, pass the archive in place of the runtime argument and use the unchanged development snapshot. The earlier nominal runner with no snapshot argument uses its prior candidate snapshot, which serves as this comparison's baseline.

```sh
baseline=.cache/quantity-request-reproduction/sop-to-action
mkdir -p "$baseline"
git archive f3615d0 | tar -x -C "$baseline"
ln -s "$(realpath ../soplang-nlu)" "$(dirname "$baseline")/soplang-nlu"
node "$fixture/run.mjs" "$baseline" "$fixture/brainvss.json"
node "$fixture/tool-ceiling.mjs" "$baseline"
```

The optional `node "$fixture/refresh.mjs" "$baseline" .` regenerates only changed-admission snapshots under `.cache/quantity-request-transfer`. Set `SOP_NLU_BRAINVSS_MODEL` to the matching installed model directory for that live run.
