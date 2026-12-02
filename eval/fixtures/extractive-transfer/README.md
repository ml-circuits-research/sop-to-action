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
