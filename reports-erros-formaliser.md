# Observed BrainVSS formalisation issues

The semantic library takes the supplied syntax circuit as its input. This log records suspected upstream issues encountered during that work. A downstream failure alone does not establish a reader error. The examples below are observations from recorded runs; they are not an estimate of the formaliser’s error rate.

## Cross-session status

The syntax team marked round 1 ready in [handoff `cc7afff`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/fixed_failures.md). We replayed the published reader revision `3cc54f4bfd067ab6f9bf4367632305e31bd4c79f` from a Git archive, using the original CPU configuration, model, station and pinned prompt digests listed below. The primary comparison uses one greedy reading. The separate up-to-three-reading run enables beam-8 alternatives.

On the 36 public turns originally missing syntax, the greedy reader now returns schema-valid circuits on 7. Those cases leave the missing-reading list and remain open for reading quality. The other 29 still produce no greedy reading. One of the five public structural observations passed its attachment check. Four still show the reported attachment or clause-form issue, including one grammatically plausible ambiguity. Private `O3` stays open and was not replayed. The original receipts, fixture inputs and baselines remain pinned to their historical revisions.

### Later reader API note

The syntax team subsequently documented a new single-reading default at `c1ca223`. It ranks greedy and beam candidates before returning one. Round 1 above measured the greedy-only behavior at `3cc54f4`. Its 29 missing readings describe that pinned configuration. The API note supplies no new case-by-case result on these 36 inputs, so the open case dispositions still use the independently reproduced round. [Pinned upstream API update](https://github.com/ml-circuits-research/soplang-nlu/blob/c5e2171/fixed_failures.md#change-in-the-reader-api-2026-12-03-1630-cet-commit-c1ca223)

## Open structural observations

### Live botanical title regression

At the sibling `soplang-nlu` revision [`25e37da`](https://github.com/ml-circuits-research/soplang-nlu/tree/25e37da882319931259137e94f3d66416193e04a), the current reader formalizes “Write a summary on Wikipedia article about Alliaria petiolata” with `syntax.nominal head="Alliaria"` and a separate `syntax.clause form=nonfinite verb="petiolata" subject=$Alliaria`. The intended article title is one nominal. The demo therefore returns `unsupported`, while the existing [article-summary integration test](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/article-summary.test.mjs) expects `article_summary_missing` with the complete title. The failure reproduces in the isolated test and the full repository suite. A2 receives this circuit as given; this report makes no downstream title repair or change to `soplang-nlu`.

The observed A1 fragment is:

```sop
@x4 syntax.relation marker="about" from=$x1 to=$x6
@x5 syntax.nominal head="Alliaria"
@x6 syntax.clause form=nonfinite verb="petiolata" subject=$x5
```

The other article-summary tests pass under the same checkout. Retest this case when the syntax session updates its `fixed_failures.md` handoff.

| Case | Recorded syntax | Why it was flagged | Evidence |
| --- | --- | --- | --- |
| `email-with-feature` — “Draft an email to Rowan requesting the cabinet with the glass doors.” | The “with” relation attaches to the request predicate. | The fixture expects the relation to run from the cabinet nominal to the doors. | [Frozen input](eval/fixtures/qualified-objects/panel.json) · [Reader comparison](eval/fixtures/qualified-objects/README.md#observed-results) |
| `note-from-source` — “Write a note to Keira requesting the receipt from the repair shop.” | The “from” relation attaches to the request predicate. | The fixture expects the receipt as owner. Both attachments admit a reading; this is an upstream ambiguity for review. | [Frozen input](eval/fixtures/qualified-objects/panel.json) · [Reader comparison](eval/fixtures/qualified-objects/README.md#observed-results) |
| `email-in-place` — “Write an email to Ellis requesting the parcel in the side locker.” | The nominal for “the side locker” omits “locker”. | The expected location head is missing from that nominal. | [Frozen input](eval/fixtures/qualified-objects/panel.json) · [Reader comparison](eval/fixtures/qualified-objects/README.md#observed-results) |
| Private review case `O3` | The saved native circuit contains two clauses. Its interrogative clause and the downstream projection have exactly the same verb value. | The reviewer interpreted that value as a noun. The formaliser supplied the disputed grammatical assignment. Promoting it to the governing action was a separate downstream decision. The transcript stays private. | Frozen opening-review packet SHA-256 `131091c076342ea42a47c509854c7b7fd66e04039b46800189450415f5a2bbd6`, case `O3`. |
| ARC-Challenge `AKDE&ED_2008_8_36`, turn 1. “A student rapidly rubs the palms of both hands together.” | `@x1 syntax.clause form=imperative verb="rubs"` lists the student (`$x0`) and the palms (`$x2`) as complements. The next clause at `@x6` is interrogative. | Check the mood and subject assignment of the opening declarative independently of the following question. A2 subsequently treats the first clause as a possible request. | [Exact native fixture](libs/semantics/eval/official-benchmarks/arc/cases/0042-01.md) · [AllenAI test split and attribution](libs/semantics/eval/official-benchmarks/arc/README.md) |

The qualified-object comparison identifies reader checkout `1f0a0b3d3e79519b5983eab7f3f1b1571eef9a00`. Its revision follow-up discusses the same attachments. The article-identity evaluation separately records a qualifier attached to the predicate and a name split across two complements. The original fixture reports retain their reproduction instructions. [Revision obligations](eval/fixtures/revision-obligations/README.md) · [Article identity](eval/fixtures/article-identity/README.md)

### Round 1 structural check

The greedy circuit for “What does kinetic energy mean?” now has one interrogative headed by `mean`, with `energy` as subject and `What` as complement. The up-to-three-reading replay returned the same sole circuit. This resolves the previously reported separation of the question word from the interrogative.

The remaining public results show these specific structures:

- `email-with-feature`: the `with` relation starts at the requesting clause in the first two readings and at the email nominal in the third. The cabinet nominal is never its owner.
- `note-from-source`: the sole reading attaches `from` to the requesting clause. That reading is grammatically plausible. The intended receipt-owned attachment remains absent.
- `email-in-place`: the `in` relation starts at the parcel nominal and points to a nominal headed by `side`. The reader treats `locker` as a clause modifier in both readings.
- `AKDE&ED_2008_8_36`: all three readings still make `rubs` imperative. They attach both student and palms as complements, with an independent following interrogative.

The published whole-reading blind rubric also accepts some readings with plausible attachments that differ from the fixture-specific checks. [Independent structural replay](libs/semantics/eval/official-benchmarks/formaliser-round1-structures.json) · [Published structural grades](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/README.md#public-structure-reports)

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

### Historical A1 replay results at the original revisions

All 22 original misses and all 14 holdout misses reproduced with zero exposed candidates. In the original cohort the decoder reported `RuntimeError: no finished reading` on nine turns. For 13 turns, the strategy constructed a circuit that failed its native syntax check. The first findings were five `coordination-needs-two-conjuncts`, four `repeated-key`, three `missing-key` and one `unknown-key`. The holdout had four decoder non-completions and ten syntax-check failures. The reader returned zero entries in its outer `rejected` list because the strategy filtered these circuits before it could offer them to the reader. There were zero reported timeouts, worker failures or replay exceptions. These observations identify the stage that returned the missing reading.

### Historical `repeated-key` traces at the original revisions

BrainVSS replays its decoded moves into a candidate and calls upstream `validateSyntax(text, sop)`. The SOP parser keeps repeated `key=value` pairs. The native syntax validator counts occurrences per wire and emits `repeated-key` when a key appears again on a slot whose schema lacks `many=true`. For example, the pinned schema declares one `syntax.relation.to` per relation and allows multiple `syntax.coordination.conjunct` or `syntax.clause.complement` values. BrainVSS returns only the first validation finding in its `invalid circuit` error. [Pinned parser and schema reader](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/lib/syntax.mjs#L83-L109) · [Pinned validator](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/lib/syntax.mjs#L133-L141) · [Pinned schema](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/schemas/syntax/schema.sop#L12-L49) · [BrainVSS call site](https://github.com/ml-circuits-research/soplang-nlu/blob/008320aeb18f1d1352afdf1a09d1e4ce4ff45bed/strategies/brainvss/index.mjs#L40-L45)

To see the wire-level findings, add `--trace-repeated-keys` to the pinned A1 replay. The local debugger observes the return from the actual validator during candidate replay and records just the finding, wire ID, wire type, key and count. Any additional repeated keys are included even if the first error was a different finding.

```sh
node libs/semantics/eval/official-benchmarks/diagnose-missing-readings.mjs --pool mtbench --id 109 --turn 1 --trace-repeated-keys
```

All six findings reproduced at the original revisions are repeated `to` slots on a candidate `syntax.relation`. These addresses belong to discarded A1 candidates.

| Pool | Publisher ID | User turn | Candidate wire | Repeated scalar key | Occurrences |
| --- | --- | ---: | --- | --- | ---: |
| `mtbench` | `109` | 1 | `@x20 syntax.relation` | `to` | 3 |
| `mtbench` | `135` | 1 | `@x43 syntax.relation` | `to` | 2 |
| `arc` | `Mercury_415082` | 1 | `@x23 syntax.relation` | `to` | 2 |
| `ifeval` | `ifeval-2602` | 1 | `@x11 syntax.relation` | `to` | 4 |
| `ifeval-transfer` | `ifeval-2577` | 1 | `@x5 syntax.relation` | `to` | 2 |
| `ifeval-transfer` | `ifeval-2943` | 1 | `@x2 syntax.relation` | `to` | 2 |

### Round 1 replay and reading-quality follow-up

| Public turns previously missing syntax | Original greedy missing | Round 1 greedy missing |
| --- | ---: | ---: |
| MT-Bench | 9 | 7 |
| ARC-Challenge | 6 | 1 |
| IFEval | 7 | 7 |
| Separate IFEval holdout | 14 | 14 |
| **Total** | **36** | **29** |

Our replay matched the published candidate counts and errors case by case for both settings. We also matched the ordered up-to-three native candidates to the published archive. The upstream blind judge accepted zero of the seven recovered greedy readings and graded all seven L1. The following quality issues are open. SHA-256 identifies the exact native circuit returned by our greedy replay.

| Pool | Publisher ID | Remaining structural issue | Greedy SOP SHA-256 |
| --- | --- | --- | --- |
| `mtbench` | [`132`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/prompts.jsonl#L103) · [readings](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/brainvss.jsonl#L103) | A list number is the grammatical subject of the clause headed by `Discuss`. | `6ae956ee6f9a46c60bd8da84bf9a051f1210000b22c50e702e7b8f2308130373` |
| `mtbench` | [`135`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/prompts.jsonl#L109) · [readings](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/brainvss.jsonl#L109) | The JSON formatting directive is a fragment headed by the nominal `Output`. | `e982d688bba568cecd766d75ceacdb7c000af10838020aa14d2f9d6e89a62514` |
| `arc` | [`Mercury_402207`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/prompts.jsonl#L169) · [readings](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/brainvss.jsonl#L169) | The reader makes `push` imperative in the declarative scenario. | `8fc3166053d777c6296ca0f0943c23939bf8df5ea8b075eba555e0ad557ad9c9` |
| `arc` | [`Mercury_7143308`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/prompts.jsonl#L218) · [readings](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/brainvss.jsonl#L218) | The possessive `'s` becomes a verb in the opening clause. | `10297467e2ad452caee89fa4ee2143aa6b8622b2c5aad225df598fdc0e0884e1` |
| `arc` | [`Mercury_7168823`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/prompts.jsonl#L221) · [readings](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/brainvss.jsonl#L221) | The reader parses `flow` as a nominal head with `rains` as a dependent. | `e235d631f0462f14b280665ff8449b8b500b3189f13b2635fa26f84e4b0dcc11` |
| `arc` | [`MCAS_2003_8_29`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/prompts.jsonl#L222) · [readings](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/brainvss.jsonl#L222) | The subject nominal is headed by `designing`, with `engineer` as a dependent. | `a8b4177b3c2e90c81f0d8329be6ffb41eb4bdecd0933306512815b9bb436fb87` |
| `arc` | [`Mercury_415082`](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/prompts.jsonl#L240) · [readings](https://github.com/ml-circuits-research/soplang-nlu/blob/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts/brainvss.jsonl#L240) | Multiple answer options are collapsed into one nominal. | `baf861ae3e2ef56c96c1a105482fb7111bd125eef905d63b1c6a7691ab0affb1` |

With up to three readings, the original published baseline produced native candidates on 27 of these turns and round 1 produced candidates on 28. The extra reading availability was ARC `Mercury_7143308`, which also recovered a greedy circuit and had no accepted candidate in either round 1 setting. The upstream judge accepted a candidate on 4 of the 28 turns with up to three readings. The four IFEval cases (`2391`, `1659`, `209`, `2602`) still returned no greedy circuit. All four already had candidates with that budget before the fix. The archived baseline does not establish that L8 acceptance was a new gain. The eight remaining up-to-three failures still produced schema-invalid circuits. [Pinned case diagnostics and published readings](https://github.com/ml-circuits-research/soplang-nlu/tree/cc7afff7e4d56ea092aa6a67c25b90a0027a516a/eval-results/2026-12-03-public-prompts)

To reproduce the round 1 comparison, use the exact current turns and hashes from the original listings below and the seven quality-follow-up IDs above. The pinned upstream `prompts.jsonl` also carries the exact affected prompt digests and structure cases. Archive the verified reader revision locally, reuse the pinned model and station from the original binding, and invoke the reader against each current turn independently with `readings: 1` and then `readings: 3`. The published `read.mjs` harness and diagnostics provide the input and output shapes.

### Open original-cohort missing readings

| Pool | Publisher ID | Missing user turn | Native fixture | Second user turn | Original A1 diagnostic | Round 1 greedy diagnostic |
| --- | --- | ---: | --- | --- | --- | --- |
| `mtbench` | [`97`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L17) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0017-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0017-02.md#request) | `no finished reading` | `no finished reading` |
| `mtbench` | [`109`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L29) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0029-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0029-02.md#request) | `repeated-key` | `repeated-key` |
| `mtbench` | [`133`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L53) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0053-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0053-02.md#request) | `no finished reading` | `repeated-key` |
| `mtbench` | [`138`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L58) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0058-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0058-02.md#request) | `unknown-key` | `unknown-key` |
| `mtbench` | [`139`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L59) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0059-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0059-02.md#request) | `missing-key` | `missing-key` |
| `mtbench` | [`142`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L62) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0062-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0062-02.md#request) | `coordination-needs-two-conjuncts` | `coordination-needs-two-conjuncts` |
| `mtbench` | [`145`](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl#L65) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/mtbench/cases/0065-01.md#request) | [Native reading](libs/semantics/eval/official-benchmarks/mtbench/cases/0065-02.md#request) | `no finished reading` | `no finished reading` |
| `arc` | [`MCAS_2005_8_7`](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/arc/cases/0013-01.md#request) | — | `no finished reading` | `no finished reading` |
| `ifeval` | [`2391`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L263) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0105-01.md#request) | — | `coordination-needs-two-conjuncts` | `coordination-needs-two-conjuncts` |
| `ifeval` | [`1659`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L128) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0119-01.md#request) | — | `coordination-needs-two-conjuncts` | `coordination-needs-two-conjuncts` |
| `ifeval` | [`3063`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L394) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0154-01.md#request) | — | `no finished reading` | `no finished reading` |
| `ifeval` | [`3001`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L387) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0173-01.md#request) | — | `coordination-needs-two-conjuncts` | `coordination-needs-two-conjuncts` |
| `ifeval` | [`1629`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L117) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0194-01.md#request) | — | `no finished reading` | `no finished reading` |
| `ifeval` | [`209`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L201) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0197-01.md#request) | — | `no finished reading` | `no finished reading` |
| `ifeval` | [`2602`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L309) | 1 | [Missing syntax](libs/semantics/eval/official-benchmarks/ifeval/cases/0210-01.md#request) | — | `repeated-key` | `repeated-key` |

### Open missing readings in the separate IFEval holdout

The 321 remaining distinct IFEval prompts produced **14 missing readings**. These 14 rows are separate from the original 22 misses in the 480-turn cohort. Holdout ordinal locates each row inside the checked-in compressed capture. Each uses `--pool ifeval-transfer` and `--turn 1`. [Frozen native archive](libs/semantics/eval/official-benchmarks/ifeval/transfer/native.json.gz) · [Archive manifest](libs/semantics/eval/official-benchmarks/ifeval/transfer/manifest.json)

| Google IFEval key | Missing user turn | Holdout archive ordinal | Original A1 diagnostic | Round 1 greedy diagnostic |
| --- | ---: | ---: | --- | --- |
| [`127`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L55) | 1 | 4 | `missing-key` | `missing-key` |
| [`286`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L360) | 1 | 19 | `no finished reading` | `no finished reading` |
| [`1348`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L68) | 1 | 67 | `coordination-needs-two-conjuncts` | `coordination-needs-two-conjuncts` |
| [`1481`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L90) | 1 | 77 | `ellipsis-outside-fragment` | `ellipsis-outside-fragment` |
| [`1592`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L109) | 1 | 87 | `unknown-key` | `unknown-key` |
| [`1667`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L129) | 1 | 97 | `ellipsis-outside-fragment` | `ellipsis-outside-fragment` |
| [`2485`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L288) | 1 | 183 | `ellipsis-outside-fragment` | `ellipsis-outside-fragment` |
| [`2577`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L301) | 1 | 189 | `repeated-key` | `repeated-key` |
| [`2859`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L359) | 1 | 226 | `no finished reading` | `no finished reading` |
| [`2905`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L368) | 1 | 230 | `ellipsis-outside-fragment` | `ellipsis-outside-fragment` |
| [`2943`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L378) | 1 | 234 | `repeated-key` | `repeated-key` |
| [`3081`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L399) | 1 | 243 | `no finished reading` | `no finished reading` |
| [`3371`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L456) | 1 | 275 | `ellipsis-outside-fragment` | `ellipsis-outside-fragment` |
| [`3703`](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl#L520) | 1 | 316 | `no finished reading` | `no finished reading` |
