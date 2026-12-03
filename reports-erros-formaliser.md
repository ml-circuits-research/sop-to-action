# Observed BrainVSS formalisation issues

The semantic library takes the supplied syntax circuit as its input. This log records suspected upstream issues encountered during that work. A downstream failure alone does not establish a reader error. The examples below are observations from recorded runs; they are not an estimate of the formaliser’s error rate.

## Cross-session status

The syntax team publishes its handoff in [soplang-nlu/fixed_failures.md](https://github.com/ml-circuits-research/soplang-nlu/blob/main/fixed_failures.md). At its update `14804b1` on 2026-12-03, **Ready to replay** was **no**. The 36 public missing readings and the reported structural cases remain open here. The syntax team's intermediate recovery counts are provisional.

When the handoff names a ready commit, replay the affected public cases at that revision using the original one-reading configuration. Track any recovery from additional beam candidates separately. Verify the reported structural attachment for structure cases. Remove accepted cases from the open list and record the verifying revision and counts. For a disagreement, keep the case open with the observed wire or missing reading and the replay settings. Historical benchmark receipts keep their original hashes.

## Open structural observations

| Case | Recorded syntax | Why it was flagged | Evidence |
| --- | --- | --- | --- |
| “What does kinetic energy mean?” | The interrogative has “kinetic energy” as subject. “What” belongs to a separate fragment. | The question word and predicate have different clause owners. The definition rule could not connect them. | [Recorded live observation and controlled comparison](docs/semantic-stage.md#required-evidence-and-unresolved-inputs) |
| `email-with-feature` — “Draft an email to Rowan requesting the cabinet with the glass doors.” | The “with” relation attaches to the request predicate. | The fixture expects the relation to run from the cabinet nominal to the doors. | [Frozen input](eval/fixtures/qualified-objects/panel.json) · [Reader comparison](eval/fixtures/qualified-objects/README.md#observed-results) |
| `note-from-source` — “Write a note to Keira requesting the receipt from the repair shop.” | The “from” relation attaches to the request predicate. | The fixture expects the receipt as owner. Both attachments admit a reading; this is an upstream ambiguity for review. | [Frozen input](eval/fixtures/qualified-objects/panel.json) · [Reader comparison](eval/fixtures/qualified-objects/README.md#observed-results) |
| `email-in-place` — “Write an email to Ellis requesting the parcel in the side locker.” | The nominal for “the side locker” omits “locker”. | The expected location head is missing from that nominal. | [Frozen input](eval/fixtures/qualified-objects/panel.json) · [Reader comparison](eval/fixtures/qualified-objects/README.md#observed-results) |
| Private review case `O3` | The saved native circuit contains two clauses. Its interrogative clause and the downstream projection have exactly the same verb value. | The reviewer interpreted that value as a noun. The formaliser supplied the disputed grammatical assignment. Promoting it to the governing action was a separate downstream decision. The transcript stays private. | Frozen opening-review packet SHA-256 `131091c076342ea42a47c509854c7b7fd66e04039b46800189450415f5a2bbd6`, case `O3`. |
| ARC-Challenge `AKDE&ED_2008_8_36`, turn 1. “A student rapidly rubs the palms of both hands together.” | `@x1 syntax.clause form=imperative verb="rubs"` lists the student (`$x0`) and the palms (`$x2`) as complements. The next clause at `@x6` is interrogative. | Check the mood and subject assignment of the opening declarative independently of the following question. A2 subsequently treats the first clause as a possible request. | [Exact native fixture](libs/semantics/eval/official-benchmarks/arc/cases/0042-01.md) · [AllenAI test split and attribution](libs/semantics/eval/official-benchmarks/arc/README.md) |

The qualified-object comparison identifies reader checkout `1f0a0b3d3e79519b5983eab7f3f1b1571eef9a00`. Its revision follow-up discusses the same attachments. The article-identity evaluation separately records a qualifier attached to the predicate and a name split across two complements. The original fixture reports retain their reproduction instructions. [Revision obligations](eval/fixtures/revision-obligations/README.md) · [Article identity](eval/fixtures/article-identity/README.md)

## Missing native readings on public benchmark inputs

The original pinned BrainVSS capture returned no native reading on **22 of 480** user turns. A second capture returned the same 22 null positions. These cases reach A2 as `missing_syntax`. In the original benchmark, a separate 75 turns supplied a native circuit and reached A2 as `no_licensed_goal`. That is a downstream interpretation outcome. [Original benchmark receipts](libs/semantics/eval/official-benchmarks/README.md#first-full-replay)

Three exact English excerpts identify representative inputs. Use their complete publisher turns for reproduction.

- LMSYS MT-Bench question 97, turn 1, begins “Act as a math teacher.” [Pinned publisher input](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L17) · [Missing native fixture](libs/semantics/eval/official-benchmarks/mtbench/cases/0017-01.md#request)
- AllenAI ARC-Challenge `Mercury_402207` begins “A 60-kg man and a 25-kg boy, both on roller skates, push off of each other using their hands.” [Pinned test split and source ID](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) · [Missing native fixture](libs/semantics/eval/official-benchmarks/arc/cases/0009-01.md#request)
- Google IFEval key 2391 begins “What's the best way to get to the train station?” [Pinned publisher input](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L263) · [Missing native fixture](libs/semantics/eval/official-benchmarks/ifeval/cases/0105-01.md#request)

### Replay in the syntax session

Run from the root of `sop-to-action`. This command replays only the selected current English prompt through the original A1 reader, before A2. MT-Bench each time uses one element of the publisher's `turns` array. Earlier user turns and assistant replies are absent from A1 input, including on a second turn. All nine missing MT-Bench inputs are on turn 1. Their turn 2 fixtures have native syntax and an empty Context because the first reading is missing.

```sh
node libs/semantics/eval/official-benchmarks/diagnose-missing-readings.mjs --pool mtbench --id 97 --turn 1
```

Use the pool shown below, the publisher ID and the one-based user turn. IFEval publisher key `K` uses `--id ifeval-K`; the other pools use their IDs verbatim. Omit `--id` and `--turn` to replay a pool's missing readings. Add `--list` to print the archived case IDs, prompt SHA-256 and reader binding without invoking A1. The runner loads the original prepared prompt from `.cache/official-a2/POOL.json` and verifies its digest before use. It checks and extracts the pinned A1 Git revision into a temporary local directory and reuses the pinned local model weights. The diagnostic record contains the generic cause category, candidate and rejection counts, and SHA-256 of the reader error. [A1 replay runner](libs/semantics/eval/official-benchmarks/diagnose-missing-readings.mjs)

| Scope | Pinned reader revision | Prepared inputs |
| --- | --- | --- |
| Original 480 turns | `008320aeb18f1d1352afdf1a09d1e4ce4ff45bed` | [MT-Bench](libs/semantics/eval/official-benchmarks/mtbench/README.md) · [ARC-Challenge](libs/semantics/eval/official-benchmarks/arc/README.md) · [IFEval](libs/semantics/eval/official-benchmarks/ifeval/README.md) |
| Separate IFEval holdout | `7a44a519cd8ebc9e93cae3f1259bee3abcdfb42a` | [IFEval transfer archive and preparation](libs/semantics/eval/official-benchmarks/ifeval/transfer/README.md) |

Both bindings use BrainVSS `v10-ka-c7-slim`, station `webmeet-2026-11-27`, CPU, one reading, delta 1, configured beam 8 and `OMP_NUM_THREADS=1`. This one-reading strategy uses the greedy decode path. The replay checks reader dependencies, weights and station SHA-256, and the captured Linux/arm64 Node, Python, NumPy and Torch versions. [Original capture binding](libs/semantics/eval/official-benchmarks/mtbench/receipt.json) · [Holdout binding](libs/semantics/eval/official-benchmarks/ifeval/transfer/manifest.json)

### Fresh A1 replay results

All 22 original misses and all 14 holdout misses reproduced with zero exposed candidates. In the original cohort the decoder reported `RuntimeError: no finished reading` on nine turns. For 13 turns, the strategy constructed a circuit that failed its native syntax check. The first findings were five `coordination-needs-two-conjuncts`, four `repeated-key`, three `missing-key` and one `unknown-key`. The holdout had four decoder non-completions and ten syntax-check failures. The reader returned zero entries in its outer `rejected` list because the strategy filtered these circuits before it could offer them to the reader. There were zero reported timeouts, worker failures or replay exceptions. These observations identify the stage that returned the missing reading.

### Who emits `repeated-key`?

BrainVSS replays its decoded moves into a candidate and calls upstream `validateSyntax(text, sop)`. The SOP parser keeps repeated `key=value` pairs. The native syntax validator counts occurrences per wire and emits `repeated-key` when a key appears again on a slot whose schema lacks `many=true`. For example, the pinned schema declares one `syntax.relation.to` per relation and allows multiple `syntax.coordination.conjunct` or `syntax.clause.complement` values. BrainVSS returns only the first validation finding in its `invalid circuit` error. [Pinned parser and schema reader](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/lib/syntax.mjs#L83-L109) · [Pinned validator](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/lib/syntax.mjs#L133-L141) · [Pinned schema](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/schemas/syntax/schema.sop#L12-L49) · [BrainVSS call site](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/strategies/brainvss/index.mjs#L40-L45)

To see the wire-level findings, add `--trace-repeated-keys` to the pinned A1 replay. The local debugger observes the return from the actual validator during candidate replay and records just the finding, wire ID, wire type, key and count. Any additional repeated keys are included even if the first error was a different finding.

```sh
node libs/semantics/eval/official-benchmarks/diagnose-missing-readings.mjs --pool mtbench --id 109 --turn 1 --trace-repeated-keys
```

All six reproduced findings are repeated `to` slots on a candidate `syntax.relation`. These addresses belong to discarded A1 candidates.

| Pool | Publisher ID | User turn | Candidate wire | Repeated scalar key | Occurrences |
| --- | --- | ---: | --- | --- | ---: |
| `mtbench` | `109` | 1 | `@x20 syntax.relation` | `to` | 3 |
| `mtbench` | `135` | 1 | `@x43 syntax.relation` | `to` | 2 |
| `arc` | `Mercury_415082` | 1 | `@x23 syntax.relation` | `to` | 2 |
| `ifeval` | `ifeval-2602` | 1 | `@x11 syntax.relation` | `to` | 4 |
| `ifeval-transfer` | `ifeval-2577` | 1 | `@x5 syntax.relation` | `to` | 2 |
| `ifeval-transfer` | `ifeval-2943` | 1 | `@x2 syntax.relation` | `to` | 2 |

### Original cohort

| Pool | Publisher ID | Missing user turn | Native fixture | Second user turn | A1 diagnostic |
| --- | --- | ---: | --- | --- | --- |
| `mtbench` | [`97`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L17) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0017-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0017-02.md#request) | `no finished reading` |
| `mtbench` | [`109`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L29) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0029-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0029-02.md#request) | `repeated-key` |
| `mtbench` | [`132`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L52) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0052-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0052-02.md#request) | `missing-key` |
| `mtbench` | [`133`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L53) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0053-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0053-02.md#request) | `no finished reading` |
| `mtbench` | [`135`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L55) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0055-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0055-02.md#request) | `repeated-key` |
| `mtbench` | [`138`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L58) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0058-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0058-02.md#request) | `unknown-key` |
| `mtbench` | [`139`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L59) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0059-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0059-02.md#request) | `missing-key` |
| `mtbench` | [`142`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L62) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0062-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0062-02.md#request) | `coordination-needs-two-conjuncts` |
| `mtbench` | [`145`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L65) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0065-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0065-02.md#request) | `no finished reading` |
| `arc` | [`Mercury_402207`](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/arc/cases/0009-01.md#request) | — | `no finished reading` |
| `arc` | [`MCAS_2005_8_7`](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/arc/cases/0013-01.md#request) | — | `no finished reading` |
| `arc` | [`Mercury_7143308`](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/arc/cases/0058-01.md#request) | — | `missing-key` |
| `arc` | [`Mercury_7168823`](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/arc/cases/0061-01.md#request) | — | `coordination-needs-two-conjuncts` |
| `arc` | [`MCAS_2003_8_29`](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/arc/cases/0062-01.md#request) | — | `no finished reading` |
| `arc` | [`Mercury_415082`](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/arc/cases/0080-01.md#request) | — | `repeated-key` |
| `ifeval` | [`2391`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L263) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0105-01.md#request) | — | `coordination-needs-two-conjuncts` |
| `ifeval` | [`1659`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L128) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0119-01.md#request) | — | `coordination-needs-two-conjuncts` |
| `ifeval` | [`3063`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L394) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0154-01.md#request) | — | `no finished reading` |
| `ifeval` | [`3001`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L387) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0173-01.md#request) | — | `coordination-needs-two-conjuncts` |
| `ifeval` | [`1629`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L117) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0194-01.md#request) | — | `no finished reading` |
| `ifeval` | [`209`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L201) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0197-01.md#request) | — | `no finished reading` |
| `ifeval` | [`2602`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L309) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0210-01.md#request) | — | `repeated-key` |

### Separate IFEval holdout

The 321 remaining distinct IFEval prompts produced **14 missing readings**. These rows are separate from the 22 above. Holdout ordinal locates each row inside the checked-in compressed capture. Each uses `--pool ifeval-transfer` and `--turn 1`. [Frozen native archive](libs/semantics/eval/official-benchmarks/ifeval/transfer/native.json.gz) · [Archive manifest](libs/semantics/eval/official-benchmarks/ifeval/transfer/manifest.json)

| Google IFEval key | Missing user turn | Holdout archive ordinal | A1 diagnostic |
| --- | ---: | ---: | --- |
| [`127`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L55) | 1 | 4 | `missing-key` |
| [`286`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L360) | 1 | 19 | `no finished reading` |
| [`1348`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L68) | 1 | 67 | `coordination-needs-two-conjuncts` |
| [`1481`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L90) | 1 | 77 | `ellipsis-outside-fragment` |
| [`1592`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L109) | 1 | 87 | `unknown-key` |
| [`1667`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L129) | 1 | 97 | `ellipsis-outside-fragment` |
| [`2485`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L288) | 1 | 183 | `ellipsis-outside-fragment` |
| [`2577`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L301) | 1 | 189 | `repeated-key` |
| [`2859`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L359) | 1 | 226 | `no finished reading` |
| [`2905`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L368) | 1 | 230 | `ellipsis-outside-fragment` |
| [`2943`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L378) | 1 | 234 | `repeated-key` |
| [`3081`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L399) | 1 | 243 | `no finished reading` |
| [`3371`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L456) | 1 | 275 | `ellipsis-outside-fragment` |
| [`3703`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L520) | 1 | 316 | `no finished reading` |
