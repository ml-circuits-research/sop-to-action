# Relative source-reference transfer

The 14 authored requests were frozen before the candidate rules were opened. Ten are positives across exact-budget summaries, contraction and register editing, shortening, and wording-preserving reshapes. Four controls distinguish source-selecting modifiers from unrelated relative predicates, a relative with an additional actor and recipient, a selector mentioned only in supplied text, and a missing passage. The source is the exact suffix of the raw prompt. Sentences and ordered output units were annotated before execution.

The score reuses the [source-selector oracle](../source-selector-transfer/README.md). It follows exact source admission and typed links through semantics, the expected plan, tool execution, and the public effect. A complete reply must actually meet its gold. Extraction requires the precise selected sentences and proof of the requested exact budget. Edits have predeclared faithful renderings. Reshaping also requires receipt-linked UTF-16 source and output ranges for each original unit, including repeated text. Controls receive credit only when no supplied-text transformation is authorized or executed. Reader failures remain unscored.

The baseline is `730828f`. Its frozen read was captured live once using an isolated repository-local archive. Before and after capture, the adjacent repository was at `7190d0cec2fb3142c4dc9553e3adcbe245ae509d` and the installed model resolved to `v10-ka-c6-slim`. The observed `model.pt` SHA-256 was `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`, and the manifest SHA-256 was `d33906d1d21138a472d216933a31e030c3a61d29408cc3384fc9eb0ec4b28289`. There was no model override. The observations bind the installed artifacts around the capture. The baseline reader did not emit model metadata itself.

## Paired results

The candidate is `a7c1f4b`. All 42 admission projections across the three panels are unchanged, so every candidate case reuses its existing read. No live candidate reads were made.

| Fresh positive requests, cumulative boundary | Baseline | Candidate |
| --- | ---: | ---: |
| Exact source admitted | 10/10 | 10/10 |
| Source-linked semantics | 10/10 | 10/10 |
| Source-linked matching plan | 1/10 | 6/10 |
| Source-linked tool execution | 1/10 | 6/10 |
| Receipt-backed public effect | 1/10 | 5/10 |
| Complete verified delivery | 1/10 | 4/10 |

The candidate adds two verified summaries and a contraction expansion. Its third new summary returns “Benches at the pier were painted last year.” It omits the required ferry timetable and receives no delivery credit. Its new register edit returns unchanged text. None of the three fresh reshape requests completes. All four controls pass in both runtimes. There are no reader-unscored fresh cases.

The earlier panels serve as development replays with their original gold and latest frozen reads. Delivery on the [15-case selector panel](../source-selector-transfer/README.md) rises from 4/11 to 8/11 positives. Delivery on the [13-case reshape panel](../reshape-transfer/README.md) remains 7/8. Their four and five controls remain passing respectively. No previously passing case loses delivery credit. [Per-case verdicts, recorded stage types, input digests, and model provenance](results.json).

## Replay

Run from the repository root with the standard adjacent `soplang-nlu` checkout. The bundled snapshots supply the reader inputs offline.

```sh
node eval/fixtures/relative-source-transfer/run.mjs
node eval/fixtures/source-selector-transfer/run.mjs
node eval/fixtures/reshape-transfer/run.mjs . eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

The following reproduces the baseline reports from a repository-local archive.

```sh
mkdir -p .cache/relative-source-transfer/archive/sop-to-action
git archive 730828f | tar -x -C .cache/relative-source-transfer/archive/sop-to-action
ln -s "$(realpath ../soplang-nlu)" .cache/relative-source-transfer/archive/soplang-nlu
node eval/fixtures/relative-source-transfer/run.mjs .cache/relative-source-transfer/archive/sop-to-action
node eval/fixtures/source-selector-transfer/run.mjs .cache/relative-source-transfer/archive/sop-to-action
node eval/fixtures/reshape-transfer/run.mjs .cache/relative-source-transfer/archive/sop-to-action eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

The optional `capture.mjs` records a new snapshot separately in the ignored cache. The optional `refresh.mjs BASELINE CANDIDATE` checks projection changes and records only cases that require another read. Keep the bundled baseline unchanged for comparisons.
