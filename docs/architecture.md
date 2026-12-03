# Follow a question through the wire runtime

With the portable database installed, run this command from the repository root.

```sh
npm run chat -- --db knowledge/data/browser.sqlite --once "What is Saturn?" --debug
```

In a measured run BrainVSS admitted one candidate. The final reply was “Saturn is the sixth planet from the Sun in the Solar System.” The trace shows exactly where those words came from.

| Boundary | Evidence in the trace |
| --- | --- |
| Reader → syntax | Two `syntax.nominal` wires have heads `What` and `Saturn`. One interrogative `syntax.clause` binds Saturn as subject and What as complement. |
| Syntax → label demand | `ground.complement_label_request` matches the clause and declared interrogative lexeme. It requests the grounded nominal label for this clause and relation. |
| Label demand → goal | `surface.raw_label` constructs the requested label. `ground.bare_lookup` emits one `plan.goal` with the original clause, label `Saturn` and relation `description`. |
| Goal → refined plan | The configured fallback lookup method supplies operation `lookup` and limit 8. One `plan.step` references the goal and method. |
| Plan → invocation | `lower.lookup` emits a `tool.lookup` referencing that step. |
| Invocation → sourced result | The indexed lookup emits a `tool.result` with status `found` plus the evidence wire `simplewiki.802.description`. The result references both the step and the record. |
| Result → reply circuit | `reply.result` emits a `cnl.render` that references the result and the selected template. |
| Reply circuit → English | The rendering primitive binds the template to the evidence-backed value. One `chat.reply` retains the result and template references. |

In the interactive CLI, `/debug` explains the **last completed user turn**. Each stage shows its library and strategy ID, catalog fingerprint, rule worlds, fired rules or operations, and emitted wires. Use `/debug full` for its full input circuit. [CLI guide](https://github.com/ml-circuits-research/sop-to-action/blob/main/demo-chat/README.md)

Text transformations also pass through `effect_verification` after tool execution. Its span-map tool checks the entire original payload and declared output layout before a transformed reply is selected. Eligible factual, arithmetic and literal text answers with presentation obligations also use this stage to verify the complete result value and requested shape. The stage can be empty when no applicable successful result needs verification. Required user effects are SOP wires carried through method selection, lowering and realization. Exact ordered payload preservation differs from whole-string equality because a valid layout can add bullet markers or change separators. [Effect contracts, verification and measured limits](supplied-text.md#required-effects-from-request-to-verified-result)

## Follow two independent branches

Run `npm run chat -- --once "Compare Saturn and Jupiter." --debug` with the portable database. In the measured run, `ground.pair_coordination` emitted one description goal. Refinement selected one method and emitted two steps and their ordered `plan.pair`. Lowering produced two invocations. Execution returned the Saturn record `simplewiki.802.description` and the Jupiter record `simplewiki.408.description`. The render input then pointed to a single `cnl.comparison` with both result references. Changing the question to ask for comparison by mass is outside this method's declared scope. [Compilation and joins](circuit-transformations.md)

## Compare a named graph property

Run `npm run chat -- --once "Compare Eiffel Tower and Mount Fuji by country." --debug` against the portable pack. The criterion selects a scoped method for P17. Refinement passes that predicate and the subject namespace to both steps. Each `tool.graph_lookup` resolves one subject and returns a `tool.result` with a canonical object IRI and a `kb.edge` source reference. The final comparison binds those results in order and emits DIFFERENT for France and Japan. With Courboin and Cheveuges it emits SAME for France. Two ambiguous subject labels, as in Paris and Rome, yield INCOMPLETE.

Birthplace uses another method declaration with P19 and the same interpreter. Replies reflect the assertions in the installed snapshot. The current graph projection carries neither statement qualifiers nor dates, and its objects are entity identifiers. Numeric magnitudes and time-qualified comparisons require additional contracts. [Wire contracts](wire-reference.md) · [Stage and dialogue evaluation](evaluation.md)

## Follow a calculation

Run `npm run chat -- --once "What is (12+8)*3-4? Answer with only the number." --debug full`. The reader can lose punctuation in its nominal heads. A rewrite joins the admitted request with its bounded expression span in the original turn and emits a typed neutral parser activation. The optional expression-analysis interpreter consumes the complete source interval and publishes neutral tokens and a tree. A separate interpreter validates source custody and binding powers. Only then do SOP rules authorize the request and lower its operators into an arithmetic plan. Refinement binds the root. Lowering allocates value slots and tool activations; a parent can run once its operands are ready. The root value here is 56. The calculator produces the complete root value. A supported separate presentation instruction binds a shared semantic answer obligation to its original syntax and lexical spans. The planner reconstructs that interpretation and verifies the content region; arithmetic parses the complete expression within it. A separate result projection verifies that the selected root value satisfies the requested shape before the shared CNL template renders the bare value. The same obligation mechanism also serves factual lookup and literal text results. [Shared obligations and verification](answer-obligations.md) [Numeric presentation evaluation](evaluation.md#numeric-answers-with-a-separate-format-instruction)

A source-supported surface interpretation can now preserve a parser edge while testing a different local owner. A fused factual name can use an exact occurrence inside the verified content region. Both proofs are reconstructed at planning; the lookup goal retains the occurrence reference. Rooted syntax membership does not discharge the meaning of an extra predicate. [Surface ownership and lexical projection](surface-roles.md)

The running pipeline has [twelve declared stages](rewrite-phases.md#the-twelve-installed-phases). The current library registry selects the shared Node reference strategy at each boundary. Expression analysis and validation can emit no evidence on a turn that needs neither expression parsing nor an independent source check. [Source-backed expression circuits](expression-circuits.md)

Source-owned action arguments use the same stage boundaries. SOP frames declare required roles and their mapping to ordered tool inputs. A source-layout tool verifies exact original values, analysis schedules an independent recheck, and validation seals the tuples before planning authorizes a complete application. The numeric operands and quoted text remain separate circuits throughout. [Action argument contracts and validation](action-application.md)

For quoted text, `source_analysis` establishes delimiter intervals and emits a tape of outside tokens and opaque literal regions. SOP forms use that tape to bind Repeat, Reverse and Count even when the reader supplies no syntax. An action fragment can finish on its own or combine with one declared outside separator and a presentation fragment that consumes the rest of the tape. The source-backed goal points to the complete interpretation, its selected literal intervals and the independent tape seal. A separately grounded syntax-backed application can contribute its own provenance. [Source regions, verification and measured limits](source-regions.md)

The graph matcher resumes ordered positive matches when a firing leaves their inputs unchanged. When a firing changes a type, it refreshes the indexes for that type and retains the start-of-stratum snapshot for collections and negative guards. [Exact trace comparisons and stress results](source-regions.md#independent-checks-and-limits)

A stage may load several rule modules. A rule can also schedule a declared native primitive within that stage. The debugger shows the paths alongside the actual firings. Source spans, operands, final values and unsupported forms are independently testable. For numeric sequence questions, extrapolation beyond the supplied observations requires a stated model assumption. For literal text tasks, the action acts on a bound source string. [Wire contracts](wire-reference.md) · [Benchmark evidence](evaluation.md#computational-tasks-on-the-conversation-benchmark)

## Format a quoted action without reader syntax

The fixture `Count “ab” in “ab ba ab”. Answer with only the number.` runs with an empty reader result. The content form binds the second literal as the source and the first as the search term. After the period, the presentation form binds the number constraint as `sem.source_answer_obligation`. Planning checks the full tape and records a `ground.source_answer_scope` on the text goal. The goal keeps both literal role references and the verified partition. [Focused source-form fixture](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/source-form.test.mjs)

The text tool returns `2`. Effect verification joins that result to its exact step, execution receipt and goal, then checks it with the installed number projection profile. The same projection verifier and CNL template render syntax-backed formatted answers. If the tool succeeds and its full result does not meet the requested shape, the reply reports `answer_format_unmet`. Native tool failures have a separate reply path. [Shared projection authority](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/answer-projection/authority.sop) · [Presentation contract and limits](source-regions.md#composing-a-presentation-suffix)

## Extract a summary from a supplied passage

Run this command from the repository root. The passage starts after the directive's colon and following whitespace. The in-memory store can be empty because the passage supplies the evidence.

```sh
npm run chat -- --storage memory --once "$(printf '%s\n\n%s' \
  'Summarize this passage in two sentences:' \
  'Boxes are stacked. River sensors record nitrate levels. The florist delivered roses. River nitrate levels fell. Paint dried.')"
```

A live BrainVSS run returned “River sensors record nitrate levels. River nitrate levels fell.”

| Boundary | Evidence in the trace |
| --- | --- |
| Reader → syntax | The source envelope stores the unmodified passage and its UTF-16 offsets in `turn.passage`. The reader receives the directive separately. |
| Syntax → goal | The admitted imperative and its sentence-count relation produce a `plan.extract_goal` that references the passage and requests exactly two sentences. |
| Goal → refined plan | The shared method-selection rules choose one eligible method. The `plan.extract_step` retains the goal, passage, method, and budget. |
| Plan → invocation | `tool.segment_extract` receives the step, passage, and method. |
| Invocation → sourced result | Segmentation emits sentence texts with passage-relative offsets. Selection records scores for every distinct candidate, identifies repeated spans, and selects the highest-ranked distinct sentences. Assembly verifies the selected spans against the passage and joins their unchanged text in source order. |
| Result → reply circuit | The result status selects a Controlled Natural Language (CNL) template. The success template reads the assembled extract. |
| Reply circuit → English | One `chat.reply` references the extraction result and template. |

The installed method defaults to up to two sentences and accepts explicit exact or maximum budgets up to eight. It bounds the passage at 16,000 UTF-16 code units and 160 sentence spans. An exact request exceeding the number of distinct spans returns an explanation without a partial summary. A maximum budget can return a shorter extract. Quoted sentences inside the passage remain source text. The segmenter treats physical line boundaries as possible sentence boundaries and preserves the selected text from each span.

The ranking uses recurring terms, a configurable stop list, and a small lead bonus. Its scores measure lexical recurrence and position. An important fact can omit the dominant vocabulary, and a repeated but irrelevant topic can outrank it. Requests for bullets, additional writing, or summaries of an earlier reply are outside this supplied-passage path. [Wire contracts](wire-reference.md) · [Evaluation](evaluation.md)

## Advisory creative paths in the A2–A7 libraries

The newer native path starts from A1 syntax without reading the original natural-language text. A2 creates an event frame and supported ports; an unambiguous nominal attachment can be cited in `sem.native_event_port.qualifier`. A3 preserves the requested action as an obligation. A4's artifact preparation identifies a possible output form, and `prepareNativeCreativePlans` looks up its SOP grammar. The grammar contributes ordered state transitions and still-open roles. For example, a story grammar can combine either a choice or an obstacle with either a consequence or a reframing. The resulting `plan.native_creative_plan` cites the exact preparation, obligation, event, form and transition wires. Removing the final transition removes the path; introducing an unrelated form works by adding SOP declarations. [A2 relation ownership](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/native-event-frames/qualifiers.md) · [A4 grammar and tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/eval/native-creative-planning/README.md)

This A4 path is advisory: `authority=none`, constraint status open, no created scene or poem, and no A5 invocation. A composition grammar's `world_mode` is a design requirement, separate from the proposed strict or metaphorical conversation preference. On the frozen 1,838-turn panel, 41 of 201 eligible artifact preparations received 162 paths. The ordinary A5 circuit still had 19 invocations in both arms. The earlier installed demo story planner below is a different, narrower execution path and is not evidence that the new A4 plans already produce replies.

## From a fiction request to an event sequence

Run the installed runtime with the following command.

```sh
npm run chat -- --storage memory --once "Write a story about a hero named Mira."
```

A live BrainVSS run introduced Mira as a hero, then narrated finding a fox cub under fallen roots, bracing those roots, clearing an opening, and guiding the cub to safety. The character and role come from the request. The fox cub and starting situation come from a declared fictional world.

Refinement binds the world and searches for a short sequence of actions that reaches its target. The route uses a branch only because the starting state makes one available. Removing that fact from the same world leads the planner to loosen and clear soil instead. The execution stage replays every precondition and effect before realization. A separate Controlled Natural Language (CNL) fragment describes each verified event. Composition checks the referenced parts and renders them in plan order. The final reply retains the result and outer template references.

The installed worlds cover a traveller, a burrowing animal, and a named character with a supported role. They provide limited fictional settings and alternate routes. For a single indefinite noun such as “a librarian”, one additional mapping can license the actor through WordNet. The declared path runs from the lemma to its noun senses, their synsets and their lexical domains. Every eligible branch must converge on the mapped person class. The binding retains the evidence even when the requested character has a separate name. “A pilot” reached multiple classes in the portable snapshot. “A sundial” reached an unmapped class. Both stopped before a story could be generated. [State and composition contracts](wire-reference.md#causal-state-planning-for-fictional-stories)

### A sentence count is a requirement on the output

“Write a five-sentence story about rabbits” carries one story goal and a separate `plan.output_bound` with `min=5`, `max=5` and a reference to the original quantity-bearing nominal. The compiler also recognizes an owned “in N sentences” phrase. It checks the source spelling because the reader can normalize away punctuation or a sign. A separate bound allows the same scene and action plan to be realized under different output requirements.

The bounded CNL operation reuses the same ordered event fragments and their templates as ordinary composition. It groups complete source sentences under a declared punctuation policy, includes any name and role introduction in the count, and checks the actual output before delivery. The installed policy permits at most two source sentences per output sentence. A solved plan that cannot meet the count returns `count_infeasible`. A recognized count without an executable artifact plan can yield `unplanned_bound`, whose explanation retains the goal and bound references. A maximum such as “at most five” still needs a dedicated grounding rule. [Evaluation](evaluation/fiction.md#exact-sentence-counts)

### Reusing the bound for a factual description

“Write a two-sentence description of Portugal” uses the same `plan.output_bound` as the rabbit story. The description method binds the requested title, selects the existing indexed lookup tool, and retains the bound on the lookup step. If the subject begins with the definite article, the planner can try both the literal title and a source-backed alternative without the article. A fallback can supply the answer only when the literal lookup returned `missing`. An ambiguous exact title requires clarification.

One matching record licenses a `cnl.source_excerpt` activation. It reads the scalar field declared by the method, selects the first distinct complete sentences in order, and retains their UTF-16 offsets and original evidence. A trailing unfinished fragment contributes no sentence. Incomplete material ahead of a later sentence invalidates the excerpt. The realization stage selects the CNL template from the verified status. The live Portugal request returned “Portugal is a country in Southern Europe on the Iberian Peninsula. Portugal is the westernmost country of Europe and part of the Mediterranean.” On the installed pack, “Describe Mount Fuji in exactly three sentences” returned `excerpt_short`. Lead selection verifies fidelity and length. It can reproduce source artifacts and it does not determine which facts a reader finds most important. [Factual evaluation](evaluation.md#source-backed-output-with-a-sentence-count)

## Who owns each part

The [wire reference](wire-reference.md) lists the contract for each type in the trace, including rule guards, method declarations and template bindings.

The sibling `soplang-nlu` reader produces the four upstream syntax types. This project owns the semantic, data, planning, execution and dialogue schemas. Production loads the knowledge packs built here. The stage declarations bind each input and output contract to an interpreter and its SOP worlds. Graph rules ground goals, select methods, lower typed activations and select reply templates. Native operations perform indexed retrieval, arithmetic, sequence evaluation, text transformation, passage extraction and template rendering. [Schemas and ownership](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/README.md) · [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Stage defaults](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/preferences/defaults) · [CNL templates](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/cnl)

The Node scheduler executes ready nodes against the same circuit revision, checks their changes and commits a wave. The stage budget limits work and the proof checker can replay execution evidence. The executor supports a declared repair policy for blocked work. [Runtime](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs) · [Scheduler](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wave-executor.mjs) · [Proof checker](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wave-proof.mjs) · [Repair and method selection](circuit-transformations.md)

## Find the first divergence

If a question produces no goal, inspect the admitted clause, interrogative binding and syntax rules. If a step exists but lookup returns `missing`, inspect its normalized label and relation in the selected database. If multiple values or a truncated candidate set produce `ambiguous`, inspect the candidate records. An unavailable index produces `unavailable` on an otherwise planned lookup. Fallback replies can also make it to `chat.reply`. Use the expected circuit at each boundary to distinguish successful delivery from fulfilling the request. [Evaluation](evaluation.md)

## From a capital question to controlled English

Run `npm run chat -- --once "What is the capital of Portugal?" --debug` with the portable pack. BrainVSS supplies an interrogative clause with “What” in complement position and “capital” as subject. An `of` relation connects “capital” to “Portugal”. The property grounding rules retain the relation as evidence on the goal. Refinement selects the method that reads the capital predicate. The indexed graph returns the triple `Q45 → P36 → Q597`, and its English object label is “Lisbon”.

The following abbreviated circuit uses short IDs for readability. The statement points to the sourced tool result. Its property name comes from the grammatical property noun.

```sop
@statement cnl.property_statement result=$result attribute="capital" entity="Portugal" value="Lisbon"
@template.property_statement cnl.template scope=property_statement status=found
  pattern="The {attribute} of {entity} is {value}."
@render cnl.render input=$statement input=$template.property_statement
```

The installed production rule creates that final activation.

```sop
@property.render graph.rule stage=1
  when="cnl.property_statement id=?statement"
  when="cnl.template id=?template scope=property_statement status=found"
  emit="cnl.render ref.input=?statement ref.input=?template"
```

Realization delivers “The capital of Portugal is Lisbon.” The same stages answer “What is the country of Mount Fuji?” with “The country of Mount Fuji is Japan.” A lookup with multiple matching entities or conflicting object values has no unique value to assert. In the installed pack “What is the capital of France?” currently triggers clarification because several entity IDs match “France”. A temporal qualifier needs its own evidence and grounding. The question “What was the capital of Portugal in 1200?” is outside the supported property frame. [Grounding](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/property.sop) · [CNL production rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/result-to-reply/property.sop) · [Template](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/cnl/answers.sop)

### Template selection and composition

The compiled program loads 92 distinct `cnl.template` wires. They include 15 document layouts and outcomes, 11 artifact-revision templates, eight article-summary templates, seven sequence templates, seven story templates, six editing templates, five each for general outcomes, comparisons, extraction and reshape, four each for arithmetic and sourced excerpts, three each for literal text and claim comparison, two answer-projection templates, and one each for a bound without an executable plan and a sourced property statement. Nineteen `cnl.fragment_template` wires provide story events separately from these outer templates. Three `cnl.result_wording` wires supply unsuccessful comparison phrases. Thirty-nine templates have fixed text; the most detailed take seven distinct fields. These counts come from deduplicating the actual compiled stage defaults by wire ID. Template fields are data references resolved by the message circuit and interpolated from its selected source.

The installed templates give each applicable scope, status, and outcome one match. A second applicable template with a distinct ID would produce a second render activation, even if the two patterns contain identical text. The turn fails the single-reply check in that case. Template order does not establish a preference. The method preference rules govern plan refinement. The reply stage has no style preference ranking or recent-template memory. Story composition explicitly joins typed fragments before rendering its outer template.

For a comparison, the reply circuit joins each operand's status and wording by its plan-step reference and renders one message. For the capital question, it assembles one statement from the sourced result and queried property.

## Continuing a factual request

After a singular description or property lookup supplies the selected answer, the reply rules can emit a `session.focus` carrying the subject, relation, producing turn number and result ID. The session commits a carry event after successful delivery. An empty export can leave the earlier frame eligible, while a recorded topic boundary excludes earlier frames and any conflicted frame on the boundary turn. The selected frame retains its internal references and original turn provenance. Sessions remain isolated. [Conversation history and active context](rewrite-phases.md#conversation-history-and-active-context)

In a measured BrainVSS/SQLite conversation, “What is the capital of Iceland?” established the `capital` relation. “And Portugal?” triggered a fresh graph lookup and produced “The capital of Portugal is Lisbon.” “What about Belgium?” then gave “The capital of Belgium is Brussels.” The current fragment supplies the new entity. The selected focus supplies the property. The value in each reply comes from a new result with its own graph evidence. A missing or ambiguous lookup on a newly grounded subject can record a topic boundary tied to its own outcome. A new anonymous session starts empty.

Current grounding admits two marked question fragments with a case-bearing nominal and checks their grammatical roles. Quoted instructions, bare noun fragments and extra qualifications fall outside these frames. Capitalization is an imperfect proxy for a name. The semantic stage can resolve a previous description topic or a revision target in the newest eligible frame. Its rules require a supported referring expression and keep competing candidates unresolved. [Export rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/result-to-reply/focus.sop) · [Continuation rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/followup.sop)

## Recorded capability-retrieval experiment

An offline experiment compared lexical, semantic and hybrid retrieval using a seven-entry SOP catalog and 49 English requests. The default chat still uses the symbolic compiler. [Results and limitations](evaluation.md#retrieving-candidate-capabilities)

A recorded local Node SQLite 3.51.3 probe confirmed FTS5 lookup and round-trip storage of a 48-byte BLOB. That build registered FTS5 and did not register Vec1 or vec0. These are recorded environment observations; no vector model or vector index is loaded by the production chat.

## Edit wording in a supplied passage

In “Expand the contractions in this text: I’m ready.”, the reader receives the directive and the passage retains its original characters. Editing also accepts a directive on its own line, including a question ending in a question mark. The reader consumes the first line break and leaves subsequent whitespace in the source. SOP classifies the revision verb, the explicit or implied passage, and the requested register separately. A SOP rule binds the request and passage into a `plan.edit_goal`. Refinement selects one declared method, its edit policy, and the rule families it can apply. The resulting `plan.edit_step` carries those references into execution.

The scanner proposes a `tool.edit_span` for each replacement with the original text, replacement, passage-relative offsets and rule reference. The application operation checks the proposals against the source and plan before reconstructing the text. Here the reply is “I am ready.” The prose policy protects quoted material, recognized email addresses, and URLs. Competing replacements for the same span return an ambiguity outcome and leave the passage intact.

Register requests use the same operations. A professional or formal wording method can change individual expressions. Its CNL template explicitly reports a partial edit. The external evaluation measures whether a verified change also satisfies the requested register. [Editing evaluation](evaluation.md#supplied-passage-wording-edits)

## Check two assertions for direct opposition

Try “The relay is a switch. The relay is not a switch. Do these statements contradict each other?” The syntax stage verifies two definite subjects and two class predicates against the bodies of the original statements. It publishes both assertions and a `plan.claim_pair` with a shared-scope reading. Its source check must account for all three sentences.

The plan selects three fields to compare. Each `tool.field_compare` reads the same two assertion wires and checks one declared field. The decision rules require matching subject and predicate and opposite polarity to establish direct opposition. The reply quotes the two statements and makes its same-reference, same-time assumption explicit. Different labels leave the comparison inconclusive. The proof compares the claims without looking up whether either is true.

The installed method covers a narrow same-turn English grammar. It cannot establish reference identity from capitalization, resolve differences of time or speaker, or compare arbitrary propositions in earlier turns. [Independent evaluation](evaluation.md#source-grounded-claim-comparison)

## Resolve a reference before planning

The stage guide traces one complete argument into a tool result and the following turn. [Semantic evidence and planning](semantic-stage.md)

After physical source analysis, `syntax_to_semantics` reads the original syntactic circuit, attested word positions and discourse context. It publishes mentions and possible antecedents. The existing `syntax_to_plan` interpreter then reads both the original syntax and any semantic evidence. Tasks with no reference can continue with an empty semantic output. A planner must still prove the requested operation, its arguments and any additional obligations before it calls a tool.

The reader schema leaves pronoun resolution to downstream interpreters. Its validator assigns lexical slots to occurrences of words. The adapter preserves those placements as `turn.lexical_span` wires with source references, word ordinals and original UTF-16 offsets. “The box” can occur twice with different positions. Wire IDs and execution order do not provide those positions. The current bridge obtains spans only for a fully validated original directive of at most 16,000 UTF-16 units and 512 tokenizer words. A mismatch with the original wording leaves positional evidence unavailable.

For “What is Portugal?” followed by “What is its capital?”, the first sourced reply can establish Portugal as the topic. The second turn binds the exact occurrence of “its”, proposes the previous description topic, and checks the possessive role. The property planner independently binds “capital”, looks up the selected owner and supplies the result to CNL. Without a previous eligible topic, the same pronoun does not license a lookup.

A mention can have no candidate, one uncommitted candidate, competing candidates, or a committed reading. The trace also distinguishes forms the current interpreter leaves unassessed. A previous verified description topic can supply a committed reading. In the same turn, declarative subjects, direct objects and selected prepositional objects can supply candidates. A rule joins the pronoun and its potential antecedent to the same input and checks that the antecedent ends before the pronoun. Each candidate retains both spans, the governing edge and its grammatical role. Repeated mentions can therefore remain distinct even when their labels agree. Quoted, reported and embedded contexts are conservatively excluded from this proposal rule.

The local rule proposes earlier participants. Choosing between them requires further evidence. A local candidate alone cannot dispatch a tool. Previously delivered text follows the typed artifact path below. [Discourse reference evaluation](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/discourse-reference)

## Revise a delivered text

After a successful textual reply, the optional `session_export` stage joins the visible `chat.reply` to its supporting result and emits `session.artifact`. It records kind, exact public text, producing turn, reply address and evidence address. The session transports this wire with the existing validated carry mechanism. Eligible outputs include stories, descriptions, supplied-text summaries and completed literal edits. The active frame can supply the delivery after unrelated turns that produced no new frame or boundary. A rejected input leaves the session at its previous completed turn.

On “Shorten the story to two sentences”, the semantic interpreter looks up the governing verb or verb–modifier pair in the SOP revision vocabulary. The artifact target points to the actual referring words. A unique compatible delivery becomes a `sem.artifact_reference`. The planner binds that reference, its text and the requested count into a `plan.extract_goal`. With no explicit count, the installed shortening preference specifies one sentence. The same segment, rank and join tools accept a supplied passage or a carried artifact. An explicit `strict_reduction` constraint requires fewer source sentences and fewer output characters. Every selected sentence retains its source offsets. A successful revision is available for a further revision and retains the original artifact kind.

In the live rabbit story, five sentences became two and then one. Another reduction produced `extract_not_shorter`. The method can omit an antecedent or an important plot event even when every surviving sentence matches the source exactly. In the Bibil dialogue, “make it larger” identifies the story and reports `artifact_expand_unsupported`. Generating a longer coherent story still needs an executable method and a way to verify its content. [Reproduction and evaluation](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/artifact-revision/README.md)

## Draft a document from source material

A document goal retains the requested format and the original governing clause. Role wires connect the addressee, tone, supplied content and purpose to their source. A hole identifies a missing or unsupported requirement. This lets the evaluator observe what the planner recovered even if it cannot deliver the document.

For “Write an email to Mira using this text: The meeting starts at noon.” the source envelope separates the directive, the explicit source marker and the body at their original positions. The planner selects an email layout with a recipient. Its compiled template invocation runs during tool execution and produces the addressed draft. Public realization forwards that value. The session then retains the delivered document for a possible revision. Literal source text is interpolated once, preserving punctuation, line breaks and placeholder-like text in the body. A bare colon can introduce drafting instructions and does not certify a verbatim body.

The encoder matches an ordered sequence of SOP lexical slots for source markers such as “with this exact body”. A marker can introduce unquoted text or a complete, balanced quotation. For a whole-body quotation, the passage offsets point inside the outer delimiter pair. Text inside that pair retains its original punctuation, line endings and nested content. A mismatched closing mark or trailing instruction prevents admission. Historical recordings using an earlier marker can retain their original boundaries only after those exact offsets have been revalidated.

### Compose from a communicative act

“Draft an email to Mira to request a copy.” can compile without a supplied body. The SOP frame connects the nonfinite request predicate to its object. The recipient and the requested object have separate evidence links. With every supported obligation accounted for, the planner selects the format and a request layout, then the template tool creates the text. A request to send the email, an unresolved modifier or a second action prevents the current method from claiming completion. The exported document is the draft shown in chat. The letter layout uses a salutation for an attested single bare name such as “Mira”. A description such as “the registrar” instead appears unchanged in a recipient header, “To: the registrar”. Literal drafts and newly composed requests share this rule.

“Draft a formal email to Mira to request a copy of the invoice for January.” illustrates two independent bindings. The semantic stage follows the noun-owned qualifier edges and verifies that their lexical spans form a contiguous constituent. The action retains the exact phrase, its root, and the references that account for its nested qualifiers. The supported tone role then selects a formal request layout through the register policy. The template uses the complete phrase as its object, and the delivered reply and saved artifact both point to the executed template result. Conditionals, competing attachments, and additional actions can leave scope unresolved and prevent execution. [Nominal phrase wires](wire-reference.md#nominal-phrase-evidence) · [Register policy](wire-reference.md#planregister_policy)
