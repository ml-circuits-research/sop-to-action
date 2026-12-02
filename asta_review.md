# Olivaw open issues

Keep an item here while its failure is reproducible or its acceptance test is missing. Remove it once the fix passes that test through the normal chat or import path. The evidence for closed issues stays in regression tests, eval transcripts and Git history.

## Chat and reasoning

| Open issue | Evidence | Close when |
|---|---|---|
| A change of subject can leave the previous entity active. | After the user moves from Mars to Mercury, turn 5 answers `2` for Mercury's moon count. Turn 6 also misses the requested correction. [Moon cards](eval/cases/classroom-moon-cards/chat.md) | The same conversation gives Mercury's count as `0`, corrects the Mars card in one sentence and returns to Mars on the final turn. A second entity pair passes the same test. |
| Recall of a stated interest or an active instruction can miss the question. | The user states a love of lighthouses and later asks for brief answers. On turns 19 and 20 Olivaw abstains or discusses the word “answer”. [Memory case](eval/cases/memory-preferences/chat.md) | Both replies use the appropriate session fact or effective preference. Changing the stated interest or replacing the brevity preference changes the corresponding answer. |
| A newly introduced full name can lose its first component. | With spaCy, “My name is Maria Silva.” stores `Silva` as `session.userName`. [Name extraction](src/rewriters/assimilate.mjs) | A real introduction followed by name recall preserves the full name; test two different multiword names and a correction in the same session. |
| A spelling preference can be lost when editing a supplied sentence. | The last turn asks for British spelling. Olivaw defines “spelling” instead of returning the edited text. [WildChat adaptation](eval/cases/wildchat-british-spelling/chat.md) | The assistant explains the US variant on turn 2 and returns the corrected sentence on turn 4. A fresh sentence and a subsequent switch back to US spelling also pass. |
| Some tools provide a sentence where the user requested a single answer. | In the planet comparison on turn 19, the reply names Neptune and continues with diameters after a one-word instruction. [Planet case](eval/cases/qud-followup/chat.md) · [Format audit](eval/diagnostics/reply-format.mjs) | The comparison returns the grounded winner alone when requested, including with the operands reversed. An ordinary comparison still explains the result. |
| Plans do not yet demonstrate reliable composition across tools. | Tool dispatch deduplicates by operation name. Several operations read the raw turn or session directly. [Dispatcher](src/rewriters/intent.mjs) · [Planner](src/rewriters/planner.mjs) | Two strategies can extract dated sentences and rewrite those sentences as bullets. A replay shows the second step consuming the first artifact. Two calls to one tool with different inputs both execute, and retrying a completed step does not duplicate it. |

## Evaluation and knowledge

| Open issue | Evidence | Close when |
|---|---|---|
| The story eval can pass even when the requested story is missing. | The case checks six factual or capability answers. On turn 3 a request for a story about Roman emperors gets a definition of “Roman” and a fact about Romania. [Expected checks](eval/cases/story-request/expected.md) · [Transcript](eval/last-run.json) | A deterministic check catches this topic substitution and a missing requested artifact. A relevant alternative wording can pass. Add a held-out prompt with a different subject. |
| Three intent labels disagree with the implementation. | “List them as bullets”, “Thanks!” and “Compare a lighthouse and a buoy” each emit an unexpected intent according to the gold set. [Intent report](eval/intent/last-run.md) | Establish the intended wires for each utterance and check their effect on execution. Correct the emitting rule or the annotation according to that contract. |
| Failure attribution is narrow outside the paired parser and date-extraction probes. | The probes expose a syntax intervention and the first failing tool boundary. Missing knowledge, missed retrieval and selection of the wrong finding still need independent controls. [Diagnostics](eval/diagnostics/README.md) | One missing-fact fixture and one present-but-missed fixture distinguish those failures using the eligible store, retrieved wire IDs and the finding selected for the reply. |
| A historical culture import cannot be rebuilt from pinned inputs alone. | The importer fetches current Wikipedia summaries and Wikidata entities. [Culture importer](src/ingest/import-culture.mjs) | A recorded revision or content-addressed snapshot reproduces the same validated SOP shards offline. A changed source can be identified from the import record. |

## Syntax integration

The local reader takes the first syntax candidate. When the parser offers alternatives, the downstream plan has no recorded comparison or selection rationale. Close when a fixture with two valid candidates demonstrates a reproducible selection using downstream evidence, retaining the selected candidate's provenance. [NLU reader](src/nlu/reader.mjs)

## Upstream report

The HMM formalizer can parse “elephants” as a verb in “Can elephants fly?” The answer then describes a fly. Replaying the reference syntax through the same strategy recovers the negative answer. Track this in `soplang-nlu`. Close here when `node eval/diagnostics/parser-differential.mjs --fresh` shows the corrected roles and answer with the current parser, alongside the penguin controls. [Reproducer](eval/diagnostics/parser-differential.mjs)
