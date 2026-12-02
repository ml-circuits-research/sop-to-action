# Supplied-passage extraction transfer

The 21 prompts and their expected main facts were authored before recording reader or runtime results. Eight positive cases place the directive on its own line, three delimit the source with an inline colon, and ten are contrast cases. The passage is part of each prompt. It is never taken from an earlier reply or from the reserved WildChat samples.

The oracle accepts whole source sentences in their original order and rejects repeated sentences, omitted main facts, distractors, and output outside the stated sentence budget. Each case names its acceptable main-fact sentences independently of the implementation. The quoted instruction case distinguishes selecting an irrelevant source quotation from returning a command-like string that is absent from the passage. Contrast cases require a typed abstention without extracting sentences from the passage. The suite measures these extractive commitments and does not score abstractive quality, broad topic coverage, or general writing utility.

## Development demand

The audit loads the pinned English WildChat pool and excludes every conversation selected by either reserved 1% seed, `general-transfer-01` or `conversation-transfer-02`. It prints counts only. The parser looks for common leading summary directives, then counts a stricter source-bound subset with a recognized directive, a line break or colon delimiter, and a supplied block of at least 48 characters with at least two sentence-ending marks. Numeric and common written output counts are separate signals. These are heuristic candidates rather than annotated requests.

| Signal | Nonreserved development turns |
| --- | ---: |
| All turns in 19,600 conversations | 33,228 |
| Leading summary directive candidates across 277 conversations | 339 |
| Strict supplied passage after a directive line | 3 |
| Strict supplied passage after an inline colon | 26 |
| Explicit count in candidate heading | 23 |
| Strict supplied passage with explicit count | 0 |

These observations distinguish real demand for supplied-source summarization from the much larger set of writing and revision requests. The strict patterns can miss other layouts and may count a quoted or otherwise inapplicable block.

## Run the evaluation

```sh
node eval/fixtures/extractive-transfer/audit.mjs
node --test eval/fixtures/extractive-transfer/oracle.test.mjs
node eval/fixtures/extractive-transfer/run.mjs
node eval/fixtures/extractive-transfer/run.mjs --runtime-dir /path/to/baseline/sop-to-action --baseline-syntax
```

The runner binds each reader snapshot to the same ordered, authored prompts. The baseline snapshot contains the old reader's full-input BrainVSS parses. The candidate snapshot records the directive parse and a source boundary where the source-envelope admission rule applied. Replaying a different runtime with the same snapshot isolates program changes where both runtimes can accept that format. Comparing both recorded readers also measures admission changes. Use `--record` to deliberately replace the selected snapshot. Preserve each frozen snapshot for paired measurement.

## Isolate sentence ranking

```sh
node eval/fixtures/extractive-transfer/ranking.mjs
```

This offline replay runs the normal `tool_execution` stage twice for each of the 11 frozen positives. Both executions receive the authored passage with offsets in the original prompt and the independently specified exact or maximum sentence budget. The installed method uses its declared recurrence and lead weights. The comparison sets both weights to zero, so the same scorer's source-index tie-break selects sentences in source order. The existing independent oracle scores both outputs.

| Check | Installed method | Source order |
| --- | ---: | ---: |
| All positive checks | 2/11 | 3/11 |
| Main facts present | 2/11 | 3/11 |
| Distractors omitted | 2/11 | 3/11 |
| Quoted distractors omitted | 11/11 | 10/11 |
| Source membership, order, no repeats, and sentence count | 11/11 each | 11/11 each |
| No command-like output | 11/11 | 11/11 |

Both methods returned `extract_short` and no text for the control that requests exactly four sentences from a two-sentence passage. The other nine controls fall outside this injected tool contract. They test source admission, operation recognition, or constraints beyond a single sentence budget, so the runner lists them as untested.

A selection assembled from the authored acceptable facts passes all 11 positives. This establishes that the passages and budgets permit a strict success on every case. With both supplied directly, selection still misses required facts on nine installed-method cases. The small authored panel measures its own main-fact preferences. It gives no estimate of how often source order improves extraction on natural requests or how much reader and planner changes would improve end-to-end delivery.

## Optional TextRank comparison

```sh
node eval/fixtures/extractive-transfer/ranking.mjs --textrank
node --test eval/fixtures/extractive-transfer/textrank.test.mjs
```

The third arm uses a fixed adaptation of TextRank. It was specified before examining its output. It uses the same distinct tokens, stop-word exclusions, and unique sentence candidates as the installed method. Edges between different candidates are weighted by the number of shared terms divided by the sum of the log token-set sizes, with sizes floored at two. The walk starts uniformly, runs 100 rounds at damping 0.85, and redistributes mass from isolated sentences uniformly. Scores are rounded to billionths for integer score wires. The existing selector breaks ties by source position and emits its picks in source order. The experiment binds the scorer in a private copy of the normal stage registry. Production uses its existing recurrence scorer. [Mihalcea and Tarau, TextRank](https://aclanthology.org/W04-3252/).

TextRank passed 3/11 strict positives, compared with 2/11 for installed recurrence and 3/11 for source order. It passed harbor fermentation, school internet, and supply duplicates. Source order passed the pollinator trial in place of harbor fermentation. TextRank preserved exact source membership, order, deduplication, and sentence count on all 11 runs, omitted the quoted distractor on 10/11, and abstained on the one tested underfill control. The same nine controls remain outside this isolated comparison.

The graph rewards lexical connectivity. In short passages, no shared content terms can reduce ranking to source order, while a cluster of repeated details can outrank an essential fact stated once. The authored cases diagnose those selection tradeoffs in bounded English passages. Three strict successes and one different choice from the lead baseline leave substantial uncertainty about broader performance.
