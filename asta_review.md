# Olivaw architecture and evaluation review

**2 December 2026.** Olivaw can already share an executable text operation across reasoning strategies. A good example is date extraction. The same request becomes an intent, a typed goal, a step that requires extraction and transformation, and a call to an eligible operation. Both an input with a date and one without a date now have an independently checkable result. The largest remaining gap for a general assistant is keeping the right referent and constraints across turns and composing several operations on their results. [Recorded circuits and replies](eval/diagnostics/stage-contract.observed.json)

## What executes today

| Boundary | Owner and actual representation | Limit relevant to generality |
|---|---|---|
| English → syntax | The [NLU adapter](src/nlu/reader.mjs) loads the sibling `soplang-nlu` reader, takes the first candidate's SOP text and passes the original `syntax.*` wires into a Circuit. The host also supplies per-sentence parses for multi-sentence input. | An incorrect subject or verb can survive schema validation and redirect retrieval. Candidate alternatives are discarded. |
| Syntax → request | S2A binds lexical cues and entities, then applies [intent patterns](knowledge/rules/intent/patterns.sop) to syntax, cues, derived features and, for explicit commands, a text prefix. It emits `turn.intent` and its arguments. | Some operations still consult raw text and session state. A saved plan alone cannot reproduce all requests. |
| Request → common plan | The [goal maps](knowledge/rules/plan/goal-maps.sop) map supported intents to goals and [skeleton templates](knowledge/rules/plan/templates.sop). Shared refinement matches required tags against declared providers before strategy forks. The plan carries references to steps and constraints. Some rows explicitly delegate to the strategy. | The implemented order is shared lowering followed by strategy execution. There is no mandatory independent subplan for each engine. A missing provider can produce a visible `plan.gap`. |
| Reasoning → execution | Decision tables, beam search, Horn regression, guided synthesis and episodic reasoning have separate implementation paths. The ensemble runs configured candidates and selects a reply. The [dispatcher](src/rewriters/intent.mjs) resolves the operation named by the plan step against the [registry](src/rewriters/index.mjs) and records completion. | Finding provenance is also used for deduplication by operation name. Before supporting two calls to the same operation on different inputs, distinguish invocations by step and input. The episodic strategy previously dispatched a single shared request twice. A regression now counts the actual operation calls. |
| Tool → reply | Operations publish findings or artifacts and the common reply layer selects what to say. Explicit search captures provider results once before forks. The CLI displays excerpts and source links. [Search contract](docs/design/search.md) | A completed step can produce zero items or an unavailable result. Execution status alone cannot establish a correct answer. The date-absent test now verifies an explicit empty result through the final reply. |

**What to keep.** The closed schemas, capability declarations, startup parity checks, candidate forks and common reply layer are useful foundations. The [current design notes](docs/design/m8-plan-first.md) are easier to implement against than the original proposal. The README previously described a decision-table-centric system, listed only part of the schemas, and the demo guide named the wrong default. The updated [entry point](README.md) and [demo guide](demo-chat/README.md) match the code. Historical proposals remain useful for intent and trade-offs.

**What to simplify next.** Give each step explicit input and result references and exercise them with a two-operation request such as “Extract the dated sentences, then rewrite those sentences as bullets.” The test should replay stored inputs with two strategies, permit different valid subplans, and require the second tool to consume the first tool's result. This is a stronger test of extensibility than adding another single-turn intent.

## Data and ownership

| Local directory under `knowledge/knowledge/` | SOP files | Wires | What they encode |
|---|---:|---:|---|
| practical | 49 | 7,555 | 4,322 standalone QA/guide wires and 3,233 context-bound QA wires |
| requests | 9 | 2,134 | Instruction, input and reference output for five request families |
| culture | 8 | 571 | 317 culture items and 254 lexical entries |
| lexicon | 2 | 94 | 84 conversational lexical entries and 10 sense records |
| bridges | 1 | 31 | Topic links and routing metadata |
| **Local data** | **69** | **10,385** | Distinct wire records. This count includes examples and lexical or routing records. |

The current [source discovery](src/storage/sop-discovery.mjs) also selects **55,883 external wires in 527 shard files from 16 SKW worlds**. Combined with local data that is **66,268 records available through these discovered sources**. These are on-disk counts, not unique propositions or retrieved facts per turn. The actual shard scan uses a curated world list and shard filters. Looking up a world in the SKW index and ingesting every published world are different operations. Run `node tools/wire-inventory.mjs` for the local breakdown. The inventory's broader `--skw` option also counts upstream files outside the chat selection.

SKW owns its published world schemas and facts. S2A owns the [culture](schemas/w.s2a.culture.schema.sop), [practical QA](schemas/w.s2a.practical.schema.sop) and [request-example](schemas/w.s2a.requests.schema.sop) definitions used for its own corpora. Planning, reasoning state and common executable operations also have local schemas. The [exporter](tools/export-to-skw.mjs) produces an SKW layout and scans top-level domain SOP files. It is not evidence that nested Dolly or TruthfulQA shards use an upstream canonical schema. No upstream repository was edited.

## Mechanical knowledge ingestion

- **Culture.** The [importer](src/ingest/import-culture.mjs) fetches English Wikipedia summaries and maps selected Wikidata properties into SOP attributes. It now distinguishes confirmed missing pages from transient failures and incomplete API responses, and finishes retrieval and validation before writing any domain files. Restarting against live sources can yield newer facts. Pin revisions or cache complete source snapshots for identical historical rebuilds.
- **Practical knowledge.** The [chat importer](src/ingest/import-chat-knowledge.mjs) reads cached Dolly JSONL and TruthfulQA CSV, selects rows deterministically, validates them, and writes numbered shards. A former normalization rule swallowed leading quantities and signs. Repairing it restored 85 Dolly records and four TruthfulQA records while preserving 7,519 wire IDs and the existing holdout cohort. Rebuilding from the same source bytes was byte-identical. Dolly attribution was corrected to CC BY-SA 3.0. [Dolly source](https://huggingface.co/datasets/databricks/databricks-dolly-15k) · [TruthfulQA source](https://github.com/sylinrl/TruthfulQA)
- **Request examples.** The [Natural Instructions importer](tools/fetch-request-datasets.mjs) selects tasks, filters and caps fields, takes the first usable reference, and deduplicates rows. The proofreading tool is implemented, but the selected sources currently yield no proofreading example shard. Reference outputs are examples, and the upstream labels have their own limitations.

None of these three import paths calls a coding agent, LLM inference service or model subscription. For expansion, first pin source revisions and record input hashes, skipped rows by reason, source licences and duplicate counts. Then add English material that targets a measured failure, apply existing schema validation, and verify that a second import adds zero duplicate records. A labelled misconception belongs in a negative field. A claim that depends on a passage needs to retain the passage. Keep a source-level holdout out of retrieval as well as training.

## What an error can actually be attributed to

- **Formalizer effect demonstrated.** On “Can elephants fly?” the archived HMM parse makes “elephants” the verb and “fly” a noun. The resulting answer is about a fly. Keeping text, strategy, state and seed fixed and substituting the reference circuit yields the correct negative answer. On “Can penguins fly?” the parse changes the route but both answers carry the negative fact. “Can penguins swim?” is a healthy control. The local diagnostic can also compare the current parsers with the frozen examples. [Replay and evidence](eval/diagnostics/README.md)
- **Tool and realization can be separated.** When no date occurred in an extraction payload, the previous tool returned no artifact and the reply layer filled the gap with unrelated material. Both a date and a zero-result response are now tested. The earlier numeric-only change also made some correct arithmetic replies abstain. Full-matrix evaluation caught the regression that the narrow format test missed. The shared reply layer now keeps existing utility answers when no exact grounded property is available.
- **Open issues.** After an indirect switch from Mars to Mercury, the assistant can retain Mars as the referent and give a correctly formatted but wrong count. In the adapted British spelling exchange, recognizing the first fact does not guarantee execution of a later copy edit under the user's preference. To distinguish missing knowledge from failed retrieval, check the expected fact in the eligible store, check whether retrieval actually returned it, and then inspect which finding was used. If any reference is missing, mark the cause unresolved. [Moon cards](eval/cases/classroom-moon-cards/chat.md) · [WildChat adaptation and provenance](eval/cases/wildchat-british-spelling/chat.md)

## Evaluation on 2 December 2026

The [saved chat matrix](eval/last-run.md) contains **20 distinct English conversations and 287 user turns**, replayed with spaCy and seed 101 for six strategies. That gives 120 transcripts and 1,722 assistant replies. There are 90 content assertions on 88 distinct turns per strategy. This covers about 31% of turns with an explicit content assertion. Free-form replies on the other turns are visible in the transcripts. The new cases cover an indirect referent switch and a real human–assistant editing request adapted from WildChat.

| Strategy | Passed content assertions | Rate | Local naturalness proxy /10 | Luna naturalness /10 | Luna correctness /10 |
|---|---:|---:|---:|---:|---:|
| ensemble (CLI default) | 51/90 | 56.7% | 7.9 | 3.0 | 3.8 |
| decision-table | 50/90 | 55.6% | 7.5 | — | — |
| beam-kernel | 50/90 | 55.6% | 7.5 | — | — |
| horn-regression | 50/90 | 55.6% | 7.5 | — | — |
| guided-synthesis | 52/90 | 57.8% | 7.5 | — | — |
| episodic-qud | 52/90 | 57.8% | 7.5 | — | — |

The 540 assertion verdicts can be recomputed from the saved transcripts with `npm run eval:rescore`. All 120 conversations matched their current definitions. A local timed run took 0.05 seconds including Node startup. The full evaluation took about 85 seconds from run creation to report output on the same machine. Replaying generation is necessary after changes to the engine or the inputs. Rescoring is sufficient for a change to the assessment of an existing reply.

Three Luna judges each read a different subset of the 20 ensemble transcripts. They saw every turn, independently of the automatic results. Each conversation received one subjective rating. The average naturalness proxy was 7.89 and Luna's mean was 3.00, with weak rank agreement (Spearman 0.34). Story generation passed all six automatic assertions, yet Luna scored the dialogue 3/10 for correctness and identified multiple unfulfilled story requests. On the adapted copy-editing task every strategy passed just 1/3 assertions and Luna scored ensemble correctness 2/10. The [scores and method](eval/judge/scores.provenance.md) record the evidence and scope. Repeating this assessment at release milestones gives a check on what the cheap indicators miss.

One such discrepancy now has a [deterministic format audit](eval/diagnostics/README.md). Across 30 explicit requests for one word, **all six strategies produced 0/30 one-word replies**. The ensemble returned only a number on **11/26** requests for that format. The penguin case illustrates the difference. All three final answers passed their content assertions, yet each contained extra prose after the requested yes or no. A format pass can also hide a wrong referent, as the Mercury case demonstrates.

The separate [intent evaluation](eval/intent/last-run.md) passed **47/50 (94%)**. “List them as bullets” emitted two extra intents. “Thanks!” emitted a thanks intent where the annotation requires none. “Compare a lighthouse and a buoy” emitted an additional compare intent alongside the expected question. Review the allowed intent sets for these two latter cases before treating them as execution defects. The measured rate includes all three mismatches.

## Where to invest next

1. **Carry explicit answer constraints into the last operation.** A one-word yes/no request should select the grounded polarity and render it once. Test correct content and exact format independently, with changed entities and polarity. This is a shared improvement for all reasoning strategies and can be measured on the existing 30 turns.
2. **Make the current subject and artifact explicit step inputs.** Use the Mars-to-Mercury switch and the British spelling follow-up as acceptance cases. Add an unrelated topic switch and an editing task with fresh source text. Inspect the binding, the retrieved record, the tool argument and the selected finding separately to locate the earliest mismatch.
3. **Prove composition across engines.** Start with extraction followed by rewriting, record the intermediate artifact, and run two different reasoning strategies on the same inputs. Then test a reusable logic operation on a new problem instance. A tool can be reusable even when a particular strategy chooses a different sequence of steps.
4. **Grow coverage from real tasks.** Keep the observed human request and source revision, write independent acceptance conditions and use fresh inputs. For editing, check preservation of names and meaning-bearing values and the requested change. For factual questions, verify grounding and contradiction. For open-ended writing, use automatic constraints as a lower bound and keep the periodic subjective review.

The architecture supports extension through shared tools and data-driven planning. The narrow score spread across six strategies, repeated format failures and lost references make the shared interpretation, state and realization layers higher priorities than a seventh reasoning strategy. Reliable general conversation is still an open engineering goal.
