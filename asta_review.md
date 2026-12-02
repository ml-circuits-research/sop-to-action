# Olivaw open issues

Keep an item here while its failure is reproducible or its acceptance test is missing. Remove it once the fix passes that test through the normal chat or import path. The evidence for closed issues stays in regression tests, eval transcripts and Git history.

## Circuit execution

The historical chat runtime can select policies in JavaScript and resolve artifact inputs from mutable session state. Track closure by execution path, causal replay and migration coverage in the [circuit execution decision](docs/design/circuit-execution.md). A known transcript passing its response checks closes only that behavioral regression.

Broad request coverage remains low. The first published wire engine delivered one task result in 347 real WildChat turns. A later build retrieved 307 of 314 named catalog keys with a correct source on spaCy while still delivering one task result on the same 347 turns. Track both populations. Close a capability gap when a newly supported user goal produces a verified artifact on independently sourced conversations and transfers to a fresh seed. An unchanged edit needs its own quality check. [Benchmark design and current evidence](docs/design/circuit-execution-generality.md) · [Latest external sample](eval/external/wire/wildchat-1m.last-run.md)

Ambiguity remains in the translation of titles with conjunctions, words with several grammatical roles, and abbreviation punctuation. Paired nominal interventions change only the syntax presented to the public engine, holding raw text and the source world fixed. Score a stable resolution for each class alongside a genuine coordination, verb or distinct label that should not resolve to the same fact. [Reader interventions](eval/diagnostics/README.md)

The new refinement machinery selects among declared methods for recognized goals. More varied outcome language and additional task families still need goal descriptions, independent terminal checks and transfer measurements. Requested qualities such as preserving quoted text and observed effect conflicts need specific causal controls before claiming coverage. [Planning acceptance](eval/diagnostics/planning-acceptance.mjs) · [Rewriting method](docs/design/circuit-execution.md#what-the-rewriting-method-establishes).

## Legacy chat and reasoning

| Open issue | Evidence | Close when |
|---|---|---|
| A change of subject can leave the previous entity active. | After the user moves from Mars to Mercury, turn 5 answers `2` for Mercury's moon count. Turn 6 also misses the requested correction. [Moon cards](eval/cases/classroom-moon-cards/chat.md) | The same conversation gives Mercury's count as `0`, corrects the Mars card in one sentence and returns to Mars on the final turn. A second entity pair passes the same test. |
| Creative follow-ups retain the cast but can repeat the same opening sentence. | The two Juh stories begin with the same sentence and use related plots. [Live dialogue](eval/cases/introduction-story-and-math/chat.md) | Two adjacent requests for a new story can retain the cast and required traits while changing the opening and events. Check with a second cast and a request that deliberately keeps the opening. |
| Recall identifies the request but can miss a question about its outcome. | On turn 9 Olivaw names the previous request and its subject. It leaves the user’s claim that it refused unanswered. [Live dialogue](eval/cases/introduction-story-and-math/chat.md) | Recall distinguishes a completed prior request from an actual abstention using the recorded outcome. Test both cases and a neutral recall question. |
| Recall of a stated interest or an active instruction can miss the question. | The user states a love of lighthouses and later asks for brief answers. On turns 19 and 20 Olivaw abstains or discusses the word “answer”. [Memory case](eval/cases/memory-preferences/chat.md) | Both replies use the appropriate session fact or effective preference. Changing the stated interest or replacing the brevity preference changes the corresponding answer. |
| A spelling preference can be lost when editing a supplied sentence. | The last turn asks for British spelling. Olivaw defines “spelling” instead of returning the edited text. [WildChat adaptation](eval/cases/wildchat-british-spelling/chat.md) | The assistant explains the US variant on turn 2 and returns the corrected sentence on turn 4. A fresh sentence and a subsequent switch back to US spelling also pass. |
| Some tools provide a sentence where the user requested a single answer. | In the planet comparison on turn 19, the reply names Neptune and continues with diameters after a one-word instruction. [Planet case](eval/cases/qud-followup/chat.md) · [Format audit](eval/diagnostics/reply-format.mjs) | The comparison returns the grounded winner alone when requested, including with the operands reversed. An ordinary comparison still explains the result. |
| Plans do not yet demonstrate reliable composition across tools. | Tool dispatch deduplicates by operation name. Several operations read the raw turn or session directly. [Dispatcher](src/rewriters/intent.mjs) · [Planner](src/rewriters/planner.mjs) | Two strategies can extract dated sentences and rewrite those sentences as bullets. A replay shows the second step consuming the first artifact. Two calls to one tool with different inputs both execute, and retrying a completed step does not duplicate it. |

## Evaluation and knowledge

| Open issue | Evidence | Close when |
|---|---|---|
| Three intent labels disagree with the implementation. | “List them as bullets”, “Thanks!” and “Compare a lighthouse and a buoy” each emit an unexpected intent according to the gold set. [Intent report](eval/intent/last-run.md) | Establish the intended wires for each utterance and check their effect on execution. Correct the emitting rule or the annotation according to that contract. |
| Failure attribution is narrow outside the paired parser and date-extraction probes. | The probes expose a syntax intervention and the first failing tool boundary. Missing knowledge, missed retrieval and selection of the wrong finding still need independent controls. [Diagnostics](eval/diagnostics/README.md) | One missing-fact fixture and one present-but-missed fixture distinguish those failures using the eligible store, retrieved wire IDs and the finding selected for the reply. |
| A historical culture import cannot be rebuilt from pinned inputs alone. | The importer fetches current Wikipedia summaries and Wikidata entities. [Culture importer](src/ingest/import-culture.mjs) | A recorded revision or content-addressed snapshot reproduces the same validated SOP shards offline. A changed source can be identified from the import record. |

## Syntax integration

The local reader preserves the ordered syntax candidates and their validation records. Chat still plans from the first usable circuit. Contextual selection remains deferred. Close this issue when a fixture with competing readings and independent evidence for the intended task demonstrates a reproducible choice, and a rejected reading cannot change session state. [NLU reader](src/nlu/reader.mjs)

## Upstream report

The HMM formalizer can parse “elephants” as a verb in “Can elephants fly?” The answer then describes a fly. Replaying the reference syntax through the same strategy recovers the negative answer. Track this in `soplang-nlu`. Close here when `node eval/diagnostics/parser-differential.mjs --fresh` shows the corrected roles and answer with the current parser, alongside the penguin controls. [Reproducer](eval/diagnostics/parser-differential.mjs)
