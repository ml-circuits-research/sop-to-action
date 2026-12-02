# Parser differential replay

Run from the repository root.

```sh
node eval/diagnostics/parser-differential.mjs
node eval/diagnostics/parser-differential.mjs --json
node eval/diagnostics/parser-differential.mjs --fresh
```

The default replays six frozen syntax inputs offline. Each pair uses the same English text, a fresh session, decision-table strategy, memory catalog, and seed 101. The HMM output is the observed parser input. The spaCy output is the reference for these three cases, with explicit assertions for the expected auxiliary, subject, and action. The archive records the upstream revision and reference model in the script. Replay uses the checked-out downstream code and knowledge.

The assertions check the question kind and semantic action alongside a narrow answer check for the requested fact. The elephant case shows a changed core answer. Both penguin-flight replies contain the correct negative fact, although the HMM route produces irrelevant definitions. The penguin-swimming case is a control with the same answer and route.

`--json` adds syntax roles, question and intent fields, entities, plan steps and rewrites, findings with source wire IDs, and the decision-table operation trace. These observations can guide follow-up investigations. The experiment varies syntax input only. Independent attribution to knowledge, planning, strategy, or tools remains unknown.

`--fresh` also runs the currently installed HMM and spaCy parsers against the same inputs. It reports whether their SOP circuits match the archive, changed, or are unavailable. Changed parses are replayed through the same pipeline. The archived assertions still govern the command's exit status.

## Task stage contracts

```sh
node eval/diagnostics/stage-contract.mjs
node eval/diagnostics/stage-contract.mjs --strict
```

This offline probe replays a date extraction request with one explicit date and a second request with no date in the supplied text. The reference comes from reading the two payloads. The probe checks the requested intent and extraction type, goal and artifact type, a goal-linked registered provider whose declared capability tags satisfy the task, the tool's findings, and the final reply. Any eligible provider can pass.

[Stored observations](stage-contract.observed.json) include the actual intent, goal, step and finding wires, the operation summaries, and the reply. Both cases pass through the final reply. In the date-absent case, the extractor publishes a zero-count `extraction_empty` result and the reply states that there are no dates. The earlier implementation emitted no result for that input, and the reply filled the gap with unrelated facts. When an output fails its contract, the report identifies the first mismatching boundary. Establishing the cause within that boundary requires a separate intervention. The source-evidence control covers the supplied payload.

The default command prints a fresh JSON report. `--strict` exits nonzero on any mismatch.

## How often BrainVSS offers alternate syntax circuits

The [recorded counts](brainvss-frequency.observed.json) cover the fixed English conversations, one seeded 1% WildChat sample, and the upstream official decode. Each denominator includes every submitted user message, including messages with zero readings. The two chat measurements replay user turns through Wire's public lexical admission with spelling off. An instruction followed by a colon can supply a separate text artifact. BrainVSS reads the instruction header in that case. The official benchmark counts readings of the full messages in the upstream archive.

```sh
node eval/diagnostics/brainvss-frequency.mjs
node eval/diagnostics/brainvss-frequency.mjs --archive eval/external/wire/wildchat-1m.last-run.json.gz
```

Both commands use the real CPU reader with up to three proposals, beam width eight and a score window of one nat. The report counts distinct validated SOP strings per call and records repeated proposals, missing calls and errors separately. Add `--include-turns` for individual case IDs, turn numbers, headers and counts. The archive supplies user text and conversation order. Its historical reader name identifies the source transcript. The rerun uses BrainVSS.

In the fixed Bibi conversation, the introduction and identity question together have two readings. Both carry the name and the question. The second adds a coordination wire between the clauses. The later request “make it larger” has one reading. These counts measure opportunities for interpretation selection. Measuring the benefit requires replaying alternatives against an independent expectation for the resulting plan or answer.

## Explicit reply format in saved conversations

Run `node eval/diagnostics/reply-format.mjs` for counts by strategy, or add `--json` for the case, turn and actual reply of every violation. It reads the saved English transcripts offline. The denominator includes only turns with an explicit “Answer with/in one word”, “Answer with a single word”, “Answer with only/just the number” or “Just the number” instruction in a separate clause. Standing preferences and numbers mentioned in passing are outside the measure.

A single word may have an apostrophe, a hyphen or terminal punctuation. A single numeric response may have a sign, decimal part, grouped thousands and a final period. This measures the shape of the entire reply. An incorrect number can satisfy the format, and a correct fact followed by unwanted commentary can fail it. Read this alongside the independent content checks. Historical reports without transcripts disclose missing coverage.

## Pinned world coverage

`world-coverage.mjs` probes whether public wire chat can retrieve the named
entries present in its pinned culture catalog. It reads and checks the source
shards independently, groups case-normalized names across shards, and samples
distinct keys with a seeded ordering. Each key gets a fresh session and a
single prompt of the form “What is NAME?” or, for biographies, “Who is NAME?”

```sh
node eval/diagnostics/world-coverage.mjs --seed 7 --per-shard 3
node eval/diagnostics/world-coverage.mjs --reader spacy --all --json
node eval/diagnostics/world-coverage.mjs --reader brainvss --per-shard 1
```

The default runs both HMM and spaCy. Repeat `--reader` to select readers,
including brainVSS.
`--all` visits every distinct key with a catalog value. Use `--example-limit`
to cap the number of failure examples per reader. `--json` emits the same
counters as structured data with shard pins. The diagnostic writes no files.

Delivery checks the typed reply status and exact catalog value for a unique
answer. Conflicting catalog values require a typed ambiguity response. Evidence
checks the original wire, shard, revision and value of every matching catalog
record, along with the source carried by the selected reply. Order and shape
check that a single factual path connects its query, result, publication and
reply in that execution order. A case can fail multiple checks. Exceptions are
counted separately as unscored. Reader totals count each key once and shard
totals count shared keys in every contributing shard.

## Nominal grounding differential

```sh
node eval/diagnostics/nominal-differential.mjs --strict
node eval/diagnostics/nominal-differential.mjs --json
```

The probe runs four catalog prompts through the public wire strategy with live HMM
and spaCy readers. Each replay uses a fresh session and the same question and
pinned sources. It supplies a minimally edited nominal interpretation through
`syntaxSopOverride`. The output shows the observed and edited syntax wires,
status, lookup key, and independently checked source IDs and digests.
`--strict` requires all replays and the unchanged passing control to return
the expected value, preserve provenance, and follow the factual query and
publication order.

| Pinned catalog wire | Observed reader results | Intervention and interpretation |
| --- | --- | --- |
| `k.cul.crime_and_punishment` | Both return `unsupported`. | Replace the coordination with one nominal while preserving its clause role. The title reading succeeds. The same text also admits a genuine coordination. |
| `k.cul.printing` | HMM answers and spaCy returns `unsupported`. | spaCy puts `Printing` in the predicate slot. Moving it to a nominal and retaining the copula succeeds. |
| `k.cul.martin_luther_king_jr` | Both return `missing_knowledge`. | Both readers omit the period from the syntax. Restoring it to the head changes the lookup result. Downstream punctuation normalization is another possible intervention. |
| `k.cul.general_relativity` | Both answer with matching provenance. | HMM splits the label across a nominal and a clause modifier while spaCy uses a nominal dependent. A complete nominal preserves both readers' successful results. |

## Planning acceptance through public chat

```sh
node eval/diagnostics/planning-acceptance.mjs
node eval/diagnostics/planning-acceptance.mjs --json
node eval/diagnostics/planning-acceptance.mjs --reader brainvss --json
node eval/diagnostics/planning-acceptance.mjs --strict
```

Each brief uses a fresh memory session, wire strategy and fixed seed. The live
HMM reader is the default. Pass `--reader` to select a different reader. The cases
pair explicitly ordered operations with requests for a numbered digest or numbered
date digest. The complete expected replies come
from reading each instruction and payload. List order, line breaks, and the
absence of extra text are part of that check.

A passing turn must also link the selected published reply through its
discourse move and finding to the delivered artifact. The audit then follows
each producer backwards through the linked planned step, eligible provider,
and executed patch and receipt to the exact supplied payload. Extra plan rows
outside the selected effect path cannot satisfy the check. The diagnostic
reports unsupported outcomes, other public outcomes, incorrect artifacts and
unwitnessed paths as distinct classifications. The JSON output preserves both
the content and path verdicts when an answered turn fails both.

On baseline revision `261b6bb`, both ordered briefs pass and both numbered
digest briefs return unsupported. With the method and provider rules in place,
all four cases pass. The default command reports observations.
`--strict` exits nonzero unless every case passes.
