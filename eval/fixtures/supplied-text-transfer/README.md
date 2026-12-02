# Supplied-text transfer

A 22-turn held-out panel measures completed, source-bound shortening, structural and register edits, and extractive summaries. It includes 12 authored positive requests, six authored controls, three original WildChat positive requests, and one original WildChat control. Each case starts an independent session. The gold depends on the user request and its supplied text. The baseline was frozen at `91b7b70` and both runtimes use the same BrainVSS snapshot.

The natural screen searches the pinned WildChat English pool for short leading edit and summary requests with a separator, multiple lines or sentences, and a numeric marker. It excludes the two reserved broad replay cohorts and conversations in the dedicated register-edit, previous information, and qualified-information panels. Hash rank makes the screening order deterministic. The fixed natural IDs were chosen from ranked candidates using only their text to complement the authored cases and avoid unnecessarily redistributing personal material. The numeric screen and manual annotation constrain the conclusions. This is a narrow transfer audit with no estimated population rate.

A positive requires a final reply backed by linked execution and realization receipts. The effect must reach the original supplied passage through typed references and validate exact UTF-16 substring bounds against the unchanged turn. The response must actually preserve the case’s predeclared facts and requested output shape. Authored extractive replies must contain the required sentences in source order. Authored register edits require one of the predeclared faithful renderings, and structural operations require exact original units and the declared structure. The exact constraints make delivery a lower bound. An edited source can be satisfactory while outside these narrow accepted forms. Quoted framing and a lack of an executable source must avoid incidental editor execution on control cases. Reader failures stay unscored.

The natural entries in the bundled reader capture contain directive syntax and source offsets. The runner resolves supplied passages from the pinned corpus by ID. Reports contain IDs and check flags in place of raw prompts and replies. [WildChat attribution and license](../../external/data/WILDCHAT-NOTICE.md).

## Paired end-to-end results

The candidate is `ef3936b`. All 22 source-envelope projections matched the baseline, so the replay reused every BrainVSS parse. The parse SHA-256 is `041c698648c97726d9f725b37e7f5bfd59d1bb428cbfa517197b4857ec806cd2`. The gold SHA-256 is `7242d4bfcb10a87e0d3c0b37a2f7b0f9b1a5077ef5ca4fca99badb522d030602`.

| Panel | Family | Cases | Reader-unscored | Complete delivery, baseline → candidate |
| --- | --- | ---: | ---: | ---: |
| Authored | Shortening | 4 | 0 | 0 → 0 |
| Authored | Register or structural edit | 4 | 0 | 0 → 0 |
| Authored | Extractive summary | 4 | 0 | 1 → 1 |
| WildChat | Shortening | 1 | 1 | — |
| WildChat | Structural edit | 1 | 0 | 0 → 0 |
| WildChat | Extractive summary | 1 | 0 | 0 → 0 |

Both runtimes completed 1 of 14 reader-scorable positives. Seven positives admitted the exact supplied source. Three had an editorial or extraction goal. The two reached register actions returned unchanged text. Six authored controls and one natural control avoided passage-consuming transformation under both runtimes. All per-case statuses and check flags were identical. [Recorded results](results.json).

After the freeze, the shortening scorer replaced an accidental backspace character in its failure-cue pattern with the intended word boundary. The gold and annotations are unchanged. The affected request was reader-unscored in both runs, so the correction leaves every recorded result unchanged.

## Isolated sentence selection

The isolated run supplies the exact known source and the sentence count stated in the prompt directly to the native extraction tool. Gold sentences remain outside every ranking input. Four authored summaries supply an exact budget and have attainable gold. The natural summary requests neutrality and supplies no sentence budget, so this fixed-budget comparison leaves it unscored. It still participates in the end-to-end comparison.

The installed ranker, source order, and experimental TextRank each passed 2 of 4 cases. The same cases passed in all three arms. This small slice provides no observed TextRank gain and the comparison does not alter production defaults.

## Replay

Run from the repository root. The bundled snapshot keeps these commands offline. The runtime needs the standard adjacent `soplang-nlu` checkout for its syntax library and schema.

```sh
node --test eval/fixtures/supplied-text-transfer/oracle.test.mjs
node eval/fixtures/supplied-text-transfer/run.mjs
node eval/fixtures/supplied-text-transfer/ranking.mjs
```

Place both historical worktrees next to the main checkout so they share the same adjacent syntax dependency.

```sh
git worktree add --detach ../sop-to-action-supplied-baseline 91b7b70
git worktree add --detach ../sop-to-action-supplied-candidate ef3936b
node eval/fixtures/supplied-text-transfer/run.mjs ../sop-to-action-supplied-baseline
node eval/fixtures/supplied-text-transfer/run.mjs ../sop-to-action-supplied-candidate
```

For an admission-policy comparison against a different runtime, `refresh.mjs BASELINE CANDIDATE` compares the current projections against the bundled read. It needs a live BrainVSS reader only for turns whose projection changes. The optional `capture.mjs RUNTIME` records fresh syntax separately under `.cache/supplied-text-transfer/`.
