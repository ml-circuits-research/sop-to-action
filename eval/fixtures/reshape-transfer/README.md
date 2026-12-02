# Reshape transfer

This panel freezes 13 authored requests independently of the implementation. The eight positives cover prose to exact-count bullets and numbered lines to one paragraph. The inputs include duplicated payloads, accented text, quotes, numbers, abbreviations and CRLF. The five controls distinguish invalid source shape or count from requests that provide no authority to reshape. The original 22-case [supplied-text transfer panel](../supplied-text-transfer/README.md) remains a separate comparison.

The end-to-end oracle checks the exact raw reply and the requested shape and number of units. It verifies that execution and the delivered effect both reach the admitted source at its original UTF-16 offsets. Each result unit must match the ordered source occurrence and its exact output span, with a receipt attributing both to the same tool activation. Repeated text must have separate witnesses. Quoted requests, missing source, and requests that combine simplification with formatting must avoid passage-consuming transformation. Invalid source shape and count can reach the tool for explicit rejection.

The separate native test gives the tool a schema-validated plan and source directly. It covers all eight positives and the two malformed shape or count controls. The other controls have no authorized typed reshape plan to inject and are assessed end to end only.

## Results

| Panel or test | Baseline `19237c0` | Candidate `3803a2f` |
| --- | ---: | ---: |
| Held-out positives with exact source admitted | 1/8 | 6/8 |
| Held-out positives with a reshape plan | 0/8 | 1/8 |
| Held-out complete deliveries | 0/8 | 1/8 |
| Held-out controls passing | 5/5 | 5/5 |
| Original panel complete deliveries | 1/14 | 3/14 |
| Original panel controls passing | 7/7 | 7/7 |
| Isolated tool positive cases | Tool absent | 7/8 |
| Isolated tool rejection controls | Tool absent | 2/2 |

The original panel has one reader-unscored positive. The candidate completes both of its previously frozen structural requests. All other original per-case verdicts are identical. The held-out panel has no reader-unscored turns. In the held-out candidate, five of the six positive requests with the exact source still stop at planning. The malformed numbered-list control reaches the tool, which rejects the skipped ordinal. The only isolated positive failure is a prose input with a hard CRLF break between sentences. The primitive accepts CRLF in numbered lines and restricts prose to one physical line. [Recorded per-case results](results.json).

The baseline BrainVSS reads were captured before the candidate was inspected. The candidate reread only the turns whose admission projection changed, six of 13 held-out and two of 22 original. The fixed-reader diagnostic also replays the baseline syntax against the candidate and remains at 0/8 held-out deliveries. The supplied snapshots make ordinary replay offline. The frozen gold and parse digests are in the report.

## Replay

Run from the repository root with the standard adjacent `soplang-nlu` checkout.

```sh
node --test eval/fixtures/reshape-transfer/oracle.test.mjs
node eval/fixtures/reshape-transfer/run.mjs
node eval/fixtures/reshape-transfer/tool.mjs
node eval/fixtures/supplied-text-transfer/run.mjs . eval/fixtures/reshape-transfer/original.candidate.brainvss.json
```

Use a clean historical archive for the baseline. The library and syntax schema resolve through the adjacent checkout.

```sh
mkdir -p .cache/reshape-transfer/archive/sop-to-action
git archive 19237c0 | tar -x -C .cache/reshape-transfer/archive/sop-to-action
ln -s "$(realpath ../soplang-nlu)" .cache/reshape-transfer/archive/soplang-nlu
node eval/fixtures/reshape-transfer/run.mjs .cache/reshape-transfer/archive/sop-to-action eval/fixtures/reshape-transfer/brainvss.json
node eval/fixtures/reshape-transfer/tool.mjs .cache/reshape-transfer/archive/sop-to-action
node eval/fixtures/supplied-text-transfer/run.mjs .cache/reshape-transfer/archive/sop-to-action
```

For the candidate with the baseline reads, call `run.mjs . eval/fixtures/reshape-transfer/brainvss.json`. The optional `capture.mjs` and `refresh.mjs` scripts write fresh reads to the ignored cache instead of replacing bundled snapshots.
