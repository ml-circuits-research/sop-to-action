---
title: Semantic evidence and planning
---

# Semantic evidence and planning

For an instruction followed by its source, `sem.supplied_directive` carries the turn, passage, declared envelope, owning clause, grammatical form, verb and aligned verb occurrence. The modal form additionally binds the listener, its lexical occurrence and the modal auxiliary's occurrence. The semantic producer checks these fields together. Only the directive enters the reader. The planner separately checks the requested edit or summary, its target and constraints. [Schema, counterexamples and live chat trace](supplied-text.md)

A supported presentation clause produces `sem.answer_obligation` with its original owner, nominal, kind, policy, lexical boundary, token and complete presentation span inventory. Planning reconstructs the same SOP interpretation before accepting a content scope. Retrieval, arithmetic and literal text results can then share a value-preserving answer verifier. [Answer obligations, worked capital trace and measured limits](answer-obligations.md)

`syntax_to_semantics` adds evidence to the current turn. `syntax_to_plan` can read that evidence alongside the original syntax. A `sem.nominal_phrase` establishes which words and edges form a nominal constituent. A `sem.reference_candidate` records a possible antecedent. A `sem.reference` or `sem.artifact_reference` records a binding under its own grammar. The planner still has to establish the requested operation, its arguments, and its scope. A task whose rules require only syntax can proceed with an empty semantic output.

`sem.surface_relation` keeps both the parser owner and a proposed surface owner. An exact lexical projection can retain a complete argument from a fused field. The planner reconstructs the relation and checks the projected source interval before using its label. Original paths and unresolved clauses remain visible. [Surface roles, maximal lexical bounds and independent controls](surface-roles.md)

The SOP schemas define fields, cardinality, and reference targets. The stage declaration specifies which wire types each interpreter can read, write internally, and publish. Graph rules specify the conditions under which one type of evidence can support another. A type-valid candidate can remain uncommitted, for example when several earlier participants could be the antecedent. [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Wire reference](wire-reference.md) · [Layer coverage](layer-coverage.md#syntax_to_semantics)

| Evidence available on a turn | What the planner can establish | When the evidence is insufficient |
| --- | --- | --- |
| A nominal and its source-aligned qualifier edges | The complete object of an eligible act | An attachment to a different predicate leaves the qualifier outside the object. |
| A mention with one or more proposed antecedents | The alternatives to retain for inspection | Competing participants leave the referent open. |
| A binding to the previous factual topic | The owner of a supported property lookup | The requested property still needs its own evidence and lookup result. |
| An exact presentation obligation and verified content region | A content request with separately accounted presentation roles | A fused factual entity, competing instruction or unsupported unit remains unresolved. |
| A binding to the preceding delivered artifact | The source of a revision | An unsupported revision or unsatisfied length constraint can still block delivery. |

In the chat CLI, `/debug` shows the last completed turn. Under the semantic and planning outputs, the compact trace follows the semantic references and prints the supporting wires, including internal candidate sets, lexical spans and policy rows. Shared evidence is printed once. `/debug full` includes the stage inputs.

## Required evidence and unresolved inputs

A required key should answer a question that a consumer can verify. For a lexical interpretation, identify the actual turn, syntactic role and aligned occurrence. For a context-dependent choice, identify the eligible evidence and the rule or policy that licensed the choice. A downstream consumer can follow an existing witness by reference. For example, the terminal-constituent check needs two required fields, its query and its verdict. Following the query reveals the turn, boundary span and expected text. This avoids copying the same context onto every wire.

Use an empty, explicitly evaluated candidate set for a search that found nothing. A competing set stays visible. A rule that needs a unique answer may emit a diagnostic, defer the choice or request clarification. An unrelated fact of the correct type cannot supply the missing evidence. Test each mandatory relation by exchanging two valid witnesses while leaving their types intact. This tests the grounding joins in addition to the schema.

| Wire asserting a decision | Mandatory context | How a missing or inconsistent value surfaces |
| --- | --- | --- |
| `sem.nominal_phrase_query` | Source turn, its unique first lexical occurrence, assembly policy and evidence inventory | A crossed anchor, a second input turn or a passage belonging to another turn prevents assembly. |
| `sem.nominal_phrase` | Source turn, root, unique syntactic governor, occupied role, assembly policy, nominals, ordered lexical spans, offsets and exact text | Missing required fields fail schema validation. The assembler skips an unaligned or multiply owned root. A qualified act matches the same root, governor and role as its own grammatical object port. |
| `sem.definition_question` | Source turn, governing clause, target nominal, nominal phrase, lexical question policy and spans for the question word, auxiliary and verb | Planning requires one constituent in the policy's target role, with the exact wording from the turn. An unexpected qualifier, unmatched source text or contextual nominal leaves the lookup unplanned. |
| `sem.reference_candidate` | Current input turn, mention, its lexical span, entity, origin and typed context evidence | The producer checks an adjacent-turn description focus or a governed earlier nominal with an aligned span. Resolution counts the proposals derived from those checks. |
| `sem.reference` | Current input turn and numbered context frame, mention, selected candidate, grammatical site, its governor and binding, focus and entity | The property planner joins the site to the same mention, governor and binding and verifies the candidate's lexical context and adjacent-turn focus. |
| `sem.artifact_request` | Current input turn, source clause, governed object, requested operation and matched revision form | The producer matches the clause's verb and optional modifier against that form before emitting the request. The target and a unique eligible prior delivery are still needed for execution. |
| `sem.resolution_state` | Current input turn, mention, status and the evaluated candidate set with its referring span | Even an empty search has an address. The producing rules match zero, one or multiple licensed candidates on the set for that mention before declaring the outcome. Only a committed binding carries a selected reference. |

Three checks have different responsibilities. The closed schema checks presence, cardinality, value type and the type of a referenced wire. The semantic producer discovers the value from syntax, aligned text, policy or session evidence. The consuming rule verifies the relationships needed for its own action. A schema-valid pointer to the wrong clause is a real counterexample. Both candidate origins require an `evidence` reference. The previous-turn branch links to a sourced description focus. The local branch links to a syntactic anchor and retains the earlier head-word span. The producing rules check the origin-specific relationships before licensing candidates for resolution. Empty candidate sets remain representable. Old saved semantic circuits need to be regenerated from syntax or supplied with the actual witnesses before use. [Schemas](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/schema/semantic) · [Mismatched reference site case](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/cases/syntax_to_plan/syntax_to_plan%252Fsemantic-reference%252Fsite-for-another-mention-cannot-authorize-lookup.md)

## How “its” reaches a capital lookup

On the frozen two-turn fixture, “Describe Uruguay.” delivers a description and exports its source result as a focus on turn 1. In “What is its capital?” the lexical span at offsets [8, 11) belongs to the dependent of the nominal for *capital*. The mention, grammatical site, license, candidate, candidate set, resolution and selected reference all require the current input. The set also requires the referring span. The reference carries the numbered context frame. The property rule checks the focus against the eligible frame and confirms that precisely one candidate survived for this occurrence. The frozen example uses the adjacent frame. The plan retains the reference through `property_source`. Montevideo comes from a separate capital edge. These are selected wires from the fixture run. [Replay and independently checked facts](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/discourse-reference)

```sop
@turn.context turn.context number=2
@carry.1.gr.6e589abeb761580f54592b4d session.focus kind=description relation=description entity="Uruguay" turn=1 result_id="gr.c74a58b2f38e29c86bcfba44.result"
@gr.2b079772771df8b6de7eff85 sem.mention turn=$turn.input nominal=$x2 span=$turn.input.span.3 form=$sem.forms.4 role=possessor token="its"
@gr.3c1044b0b599b9c6a524892a sem.reference_site turn=$turn.input mention=$gr.2b079772771df8b6de7eff85 governor=$x1 binding=possessive_role
@gr.7cdcec2f0e3739fcb5e9c6c1 sem.reference turn=$turn.input context=$turn.context candidate=$gr.42a45422763874a45892b859 site=$gr.3c1044b0b599b9c6a524892a mention=$gr.2b079772771df8b6de7eff85 governor=$x1 binding=possessive_role focus=$carry.1.gr.6e589abeb761580f54592b4d entity="Uruguay"
@gr.b196f6eb5bf8312c67ed36c9 sem.candidate_set turn=$turn.input span=$turn.input.span.3 mention=$gr.2b079772771df8b6de7eff85 candidate=$gr.42a45422763874a45892b859
@gr.d917529a61181cf3dc55ed1e sem.resolution_state turn=$turn.input mention=$gr.2b079772771df8b6de7eff85 basis=$gr.b196f6eb5bf8312c67ed36c9 reference=$gr.7cdcec2f0e3739fcb5e9c6c1 candidate=$gr.42a45422763874a45892b859 status=bound
@gr.124627c8f2509caaeb7740d1 plan.goal source=$x1 context=$carry.1.gr.6e589abeb761580f54592b4d property_source=$gr.7cdcec2f0e3739fcb5e9c6c1 property_nominal=$x2 relation=capital label="Uruguay"
@gr.25ca96746ec858d28260f4ca.reply chat.reply text="The capital of Uruguay is Montevideo." result=found source=$gr.36ea31981776cc16a2a59dd8 template=$template.property_statement
```

Removing the turn reference fails the closed schema. Pointing it to another valid turn or swapping the referring occurrence breaks the join. Neither defect should authorize a plan. On the 13-case factual replay the independent oracle verified this complete chain in five cases. Four also had a verified property answer. The 18-case broader discourse replay had no verified factual binding.

## When the same words can name different entities

The semantic phrase retains the source wording, including a leading article. Description planning keeps the full label on the goal. Before refinement can use a shorter label, an installed SOP policy can ask the graph to resolve the two labels exactly in the same namespace. The observation records the query, status, count on each side capped at two, and the entity ID for each uniquely resolved label. An agreement can license a case-preserving alternative. A known conflict or ambiguity blocks the substitution. A literal lookup still has priority. The existing lowercase grammatical fallback can proceed with incomplete graph coverage, so its identity remains uncertain. The comparison is part of planning and can only speak for the installed graph. [Measured alias transfers](evaluation.md#identity-checks-before-removing-a-definite-article)

## Bind a lexical question

In the controlled syntax fixture for “What does kinetic energy mean?”, the lexical question policy assigns the interrogative complement to “What” and selects the subject as the definition target. The lexical alignment pass connects the question word, auxiliary and predicate to their exact source spans. The nominal assembly in `syntax_to_semantics` produces the subject constituent. Within `syntax_to_plan`, the first rule pass verifies that those parts account for the whole question and licenses the internal `sem.definition_question` wire. The next pass lowers a unique license into a `kind_definition` goal and keeps the surface constituent as its lookup label. The goal retains the evidence reference. [Question policy](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/lexical-definition.sop) · [Grounding rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/lexical-definition.sop)

## Trace a qualified request

The following wires came from a runtime replay of “Draft a formal email to Mira to request a copy of the invoice.” The replay used a hand-authored syntax override and captured the stages. The excerpts preserve the original addresses and offsets. The documentation test replays both turns and checks each displayed wire by address, type and attributes. Run `node --test libs/evaluation/test/semantic-documentation.test.mjs` to verify the excerpts. They show the full path from the requested object to delivery and omit lexical spans outside that object, other semantic facts, intermediate activations and receipts, and most installed declarations.

```sop
@draft syntax.clause form=imperative verb="Draft" complement=$email
@email syntax.nominal head="email" dependent="a" dependent="formal"
@audience syntax.relation from=$draft to=$mira marker="to"
@mira syntax.nominal head="Mira"
@purpose syntax.relation from=$draft to=$request marker="to"
@request syntax.clause form=nonfinite verb="request" complement=$copy
@copy syntax.nominal head="copy" dependent="a"
@of syntax.relation from=$copy to=$invoice marker="of"
@invoice syntax.nominal head="invoice" dependent="the"
@turn.input turn.input text="Draft a formal email to Mira to request a copy of the invoice."
@turn.input.span.9 turn.lexical_span turn=$turn.input source=$copy field=head occurrence=1 first=9 last=9 start=42 last_start=42 end=46 text="copy"
@turn.input.span.10 turn.lexical_span turn=$turn.input source=$copy field=dependent occurrence=1 first=8 last=8 start=40 last_start=40 end=41 text="a"
@turn.input.span.11 turn.lexical_span turn=$turn.input source=$of field=marker occurrence=1 first=10 last=10 start=47 last_start=47 end=49 text="of"
@turn.input.span.12 turn.lexical_span turn=$turn.input source=$invoice field=head occurrence=1 first=12 last=12 start=54 last_start=54 end=61 text="invoice"
@turn.input.span.13 turn.lexical_span turn=$turn.input source=$invoice field=dependent occurrence=1 first=11 last=11 start=50 last_start=50 end=53 text="the"
@nominal.phrase.policy sem.nominal_phrase_policy marker="of" marker="for" marker="with" marker="from" marker="in" marker="on" marker="at" marker="by" marker="to" marker="about" gap="^(?:\\s*|[-‐‑])$"
@gr.bf064a3d8a6cc7dc90702565.phrase.1 sem.nominal_phrase turn=$turn.input root=$copy governor=$request role=complement policy=$nominal.phrase.policy nominal=$copy nominal=$invoice relation=$of span=$turn.input.span.10 span=$turn.input.span.9 span=$turn.input.span.11 span=$turn.input.span.13 span=$turn.input.span.12 start=40 end=61 text="a copy of the invoice"
```

The inclusive word ordinals `first` and `last` locate the words in the directive. The half-open UTF-16 offsets `start` and `end` slice the original text. Span addresses reflect occurrence alignment and can appear out of word order. The phrase lists its spans in source order, so `span.10` for “a” comes before `span.9` for “copy”. `$of` connects the root `$copy` to the qualifier `$invoice`, and the full phrase equals the original substring at offsets `[40, 61)`. Where a supplied passage has been admitted, the adapter aligns syntax against the directive. A marker inside the passage therefore supplies no nominal qualifier evidence.

```sop
@register.formal_request plan.register_policy tone="formal" tone="professional" act=request format=email format=letter register=formal
@gr.eab8396a336f3f8f10c3c343 plan.document_goal request=$turn.input clause=$draft artifact=$email format=email
@gr.ff0ade8efe49b16c979b57e2 plan.document_role goal=$gr.eab8396a336f3f8f10c3c343 role=audience evidence=$audience target=$mira value="Mira"
@gr.84113b44af1130da0035c4c8 plan.document_role goal=$gr.eab8396a336f3f8f10c3c343 role=tone value="formal" evidence=$email
@gr.06616a59e310be5906311444 ground.document_object_port goal=$gr.eab8396a336f3f8f10c3c343 act=request predicate=$request evidence=$purpose governor=$request role=complement object_source=$copy
@gr.418827a612dc5e94919d49cc plan.document_act goal=$gr.eab8396a336f3f8f10c3c343 act=request object="a copy of the invoice" object_phrase=$gr.bf064a3d8a6cc7dc90702565.phrase.1 object_qualifier_nominal=$invoice object_qualifier=$of predicate=$request evidence=$purpose object_source=$copy
@gr.7b62adcd4d2de227a8b5f47e plan.document_role goal=$gr.eab8396a336f3f8f10c3c343 role=purpose evidence=$purpose target=$copy predicate=$request value="request a copy of the invoice"
@gr.9edb01be80c255a9427be045 plan.document_register action=$gr.418827a612dc5e94919d49cc role=$gr.84113b44af1130da0035c4c8 policy=$register.formal_request register=formal
@gr.ff3db38c5995ce9e1b1efc67 plan.document_act_ready goal=$gr.eab8396a336f3f8f10c3c343 action=$gr.418827a612dc5e94919d49cc format=email audience="Mira"
@document.formal.request.to cnl.template scope=document_act_layout status=composed pattern="{heading}{act_body} Thank you for considering my request." field.act_body=object budget.act_body=sentence unit.act_body="I am writing to request {object}." field.heading=audience budget.heading=structural unit.heading="To: {audience}\n\n"
@document.formal.email.to cnl.document_act_layout register=formal act=request format=email addressed=true address=recipient template=$document.formal.request.to
@gr.3f5a54eb6e626f3ee13fac46 plan.document_act_step ready=$gr.ff3db38c5995ce9e1b1efc67 object="a copy of the invoice" audience="Mira" audience_role=$gr.ff0ade8efe49b16c979b57e2 layout=$document.formal.email.to register_source=$gr.9edb01be80c255a9427be045
@gr.140fde6a43ff960c131e752a tool.template_render source=$gr.3f5a54eb6e626f3ee13fac46 template=$document.formal.request.to input=$gr.3f5a54eb6e626f3ee13fac46 input=$document.formal.request.to
@gr.140fde6a43ff960c131e752a.result tool.template_result invocation=$gr.140fde6a43ff960c131e752a value="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." required_count=2
@gr.140fde6a43ff960c131e752a.unit.1 tool.template_unit result=$gr.140fde6a43ff960c131e752a.result text="To: Mira\n\n" start=0 end=10 field=audience budget=structural
@gr.140fde6a43ff960c131e752a.unit.2 tool.template_unit result=$gr.140fde6a43ff960c131e752a.result text="I am writing to request a copy of the invoice." start=10 end=56 field=object budget=sentence
@gr.048cd10b9cba146de9dcbd39.reply chat.reply text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." result=document_composed source=$gr.140fde6a43ff960c131e752a.result template=$document.reply.composed
@gr.fa071540b829b4674f678406 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." turn=1 reply_id="gr.048cd10b9cba146de9dcbd39.reply" evidence_id="gr.140fde6a43ff960c131e752a.result" required_count=2
@gr.f646bb87650d4551a77a4010 session.required_unit artifact=$gr.fa071540b829b4674f678406 role=communicative_intent predicate=request argument="a copy of the invoice" budget=sentence text="I am writing to request a copy of the invoice." start=10 end=56 origin_id="gr.140fde6a43ff960c131e752a.unit.2" origin_turn=1
@gr.ad061bd14c41d5fa90084ab7 session.required_unit artifact=$gr.fa071540b829b4674f678406 role=audience predicate=address argument="Mira" budget=structural text="To: Mira\n\n" start=0 end=10 origin_id="gr.140fde6a43ff960c131e752a.unit.1" origin_turn=1
```

The request frame produces a `ground.document_object_port` with `$request` as governor, `complement` as role, and `$copy` as object. The semantic phrase records the same governor and role, together with the policy that licensed its qualifier markers and lexical gaps. The act rule checks that the object port and phrase agree on the governor, role, and root. The resulting `plan.document_act.object_phrase` retains the matched evidence. The planner accounts for the qualifier relation and the descendant nominal as part of this object. It checks the remaining syntax for additional requirements before it produces `plan.document_act_ready`. For this supported email request, a unique tone role and the installed policy establish the formal register. Refinement retains that proof in `register_source` and selects a matching layout. The tool renders the exact object and the public reply and artifact both identify the rendered result. [Document act rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document-act.sop) · [Document scope rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document.sop) · [Qualified-object evaluation](evaluation.md#grounding-the-first-draft)

A live BrainVSS run on the same kinetic-energy question returned one reading. It assigned “kinetic energy” to the interrogative subject, but attached “What” to a separate fragment. The shared clause required by the policy was absent, so the turn stopped before lookup. In “What does expeditor mean?” the reader put the two roles on the same clause. That turn produced all eight required fields, reached the installed pack and returned a source miss. This pair distinguishes a reader attachment error from absent knowledge.

## Rank competing reference candidates

The `referenceRankingStrategies` preset adds a SOP rule world to `syntax_to_semantics`. Pass it as `stageStrategies` to the stage runner and include a profile and preference rows in the input context. The separate `localFirstReferenceStrategies` preset loads the following example from SOP.

```sop
@reference.local_first sem.reference_policy name="Local antecedent first"
@reference.local_first.local sem.reference_preference policy=$reference.local_first origin=prior_mention rank=10
@reference.local_first.history sem.reference_preference policy=$reference.local_first origin=previous_description rank=20
```

For “The crate lost its lid.” with a retained description of Portugal, the semantic stage licenses proposals from the earlier syntactic head and the available description. This profile assumes the earlier syntactic antecedent. Swapping the two ranks assumes the retained description. Equal ranks leave the proposals tied. The premise of the local proposal is a governed nominal and an earlier head span witnessed in the raw turn. The policy ranking offers no additional entity evidence.

The stage retains the existing candidate set and ambiguity state and publishes rank provenance and an optional assumption in `sem.reference_decision`. The default profile is absent, and the ordinary binding contract for planning continues to use `sem.reference`. [Strategy presets](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/src/strategies/reference-ranking.mjs) · [Wire reference](wire-reference.md#semreference_decision) · [Stage tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/test/reference-ranking.test.mjs)

## Preserve an imperative before choosing a capability

The isolated library entry `interpretSemanticGoals(turn.semantics.wires)` groups the interpreted request around one `sem.request_goal` per recognized goal occurrence. Each group's transitive references lead back to its source and evidence. An unknown verb can still carry a goal. A direct question can identify what is being asked and keep an unresolved target. A second-person modal can retain both question and request readings. The returned `sem.interpretation_outcome` distinguishes missing syntax, available syntax without a licensed goal, and the presence of goal hypotheses. The complete input stays available in each of these outcomes. [Library API](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/src/interpret-goals.md) · [Question evaluation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/question-goals/README.md)

Semantic adequacy measures fidelity to the user's request in context. Changing the downstream tool catalog leaves the semantic evidence intact. Changing the remembered subject or artifact can change a particular semantic option, which must cite its source. The default command strategy keeps grammatical evidence and publishes role hypotheses backed by contextual witnesses. A broader linguistic-frame strategy remains available for stage comparisons. Eight blinded command pairs showed three lower ratings and five unchanged when the broader interpretation was presented. The early question projection improved three of eight independent question ratings. Both samples cover recognized, screened turns. [Paired command judgments](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/command-roles/review-sol.json) · [Paired question judgments](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/question-goals/review-sol.json)

The isolated `projectCommandCandidates(turn.semantics.wires)` entry can preserve a directly addressed imperative even when the tool catalog has no entry for its verb. A `sem.command_candidate` links the current turn, clause and verb occurrence. A `sem.command_port` links a grammatical complement to its exact head occurrence or a prepositional object to its relation and marker. For a supported outer command with a quoted or explicitly delimited payload, the candidate carries the tail intact and leaves its internal argument structure open. A supplied constraint or preference can attach to a supported, source-aligned role. The original turn stays addressable throughout. [Wire schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/semantic/command-candidate.sop) · [Projection rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/command-candidate/rules.sop) · [Evaluation and coverage](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/command-candidates/README.md)

## Ground an open property reference in dialogue

The read-only planning consumer can request a provisional argument using the following semantic wires. Its SOP rules verify that the demanded predicate, candidate and proof belong to the same role. [Planning contract](circuit-transformations.md#from-an-open-goal-to-tool-arguments)

`createDialogueSemantics()` activates relation evidence in its normal semantic stage. The supported open slots are the antecedents in copular property questions with a nominal possessive or an `of` attachment, such as “What is its capital?” and “What is the capital of it?” The rules require the current saved syntax, typed reference site, and aligned mention and property spans. They preserve the licensed local, dialogue, and session candidates with their original source references.

Use the turn's `semantics.outputs` to inspect the slot, candidate alternatives, predicate demand, result, and attributed evidence. The complete `semantics.wires` array is the outgoing circuit, and `conversation.readCircuit(turn.semantics.id)` reads its archived, turn-scoped copy. The evidence can support a provisional antecedent, leave candidates open, record a tie, or report that the current reading or store supplies insufficient evidence. The semantic stage retains its original reference states, and a relation assumption does not create a committed binding.

The dialogue runtime opens the installed browser graph read-only when the first licensed lookup needs it. Pass `{ knowledgeStore }` to borrow an existing memory or SQLite store. An explicit `null` represents an absent store. Call `runtime.close()` when finished. The runtime closes its own store and the caller closes any borrowed store.

A caller can pass `relationConstraints` to `conversation.turn()` as typed `relation.constraint` wires. Each constraint references one current property nominal or semantic reference site and carries an exact object IRI in `require`, `forbid`, or both. The rules first verify the target against the licensed role. A matching `forbid` edge excludes that subject candidate and keeps the edge as proof. Other values attached to that subject do not override the exclusion. A missing required edge leaves the candidate open. [Relation evidence contracts](relation-evidence.md) · [Wire reference](wire-reference.md#relationconstraint)

## Constraints and preferences

A guard checks eligibility at a particular stage. For example, two possible parents for the same nominal prevent a unique constituent. An unaccounted-for relation or a second action leaves a `plan.document_hole`, so a document with a hole never becomes ready. A supported tone role selects a layout only for a proved communicative act. An unsupported or conflicting tone leaves the document unavailable. Required fields catch missing or mistyped references at validation. The grounding rules also check agreement between otherwise well-typed facts. Where an object port and phrase disagree or several phrase candidates compete, the planner cannot account for the qualifier scope and no tool invocation follows. [Document register rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document-register.sop)

The program loads typed default wires from `preference_world` and `context_world` declarations. A `wire.stage_preference` specifies execution budgets such as maximum waves and firings. Other policy wires become ordinary typed stage inputs. The rules define what those policies do and how conflicts are handled.

- **An explicit turn constraint.** “Shorten it.” can use the installed one-sentence maximum when a unique prior artifact is available. “Shorten it to one sentence.” instead grounds an exact count from the turn. The explicit count suppresses the bare-default branch, and both branches require strict reduction. An unsupported count or additional constraint can yield `artifact_constraint_unsupported`. [Revision planning rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/artifact-revision.sop)
- **A policy override.** In the lookup refinement fixture, omit `preference.method.scoped` and supply `@preference.reverse plan.method_preference preferred=default over=scoped`. This changes the selected method while keeping the goal and both eligible methods fixed. Supplying both policies leaves both candidates dominated. Omitting both policies leaves both undominated. Neither case yields a unique executable step. Changing the deployed default requires changing its SOP world and recompiling the program. The ordinary session `turn()` interface offers stage capture and syntax replay. It has no general preference-setting operation or durable user-preference storage. [Reversed method preference case](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/cases/plan_refinement/plan_refinement%252Fmethod-preference-intervention%252Freversed-preference.md) · [Session and compiler](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

## What crosses a turn boundary

Lexical spans, phrase evidence, and plan wires belong to one turn. A trace address such as `turn.input.span.2` can recur on a later turn with a different meaning. Within a session, an exported `session.artifact` records the producing turn and the original reply and evidence addresses. The artifact and its `session.required_unit` wires appear with addresses qualified by their producing turn when the frame is selected. The artifact reference on each unit is rebased to the carried artifact. Its `origin_turn` and `origin_id` still identify the original `tool.template_unit` in that session.

The next turn in this replay was “Shorten it to one sentence.” The request's `form` identifies the policy that matched “Shorten”. A comparative such as “make it larger” must match both the verb and the modifier. Before grounding the limit, the planner checks the form against the requested operation and confirms that the source clause governs the stated object. The extract step binds the required units belonging to the carried email. The candidate and its committed reference identify the same current input and numbered context frame. The excerpt omits the mention, tool activations and ranking details. [Revision binding fields](wire-reference.md#planartifact_revision_binding)

```sop
@turn.context turn.context number=2
@carry.1.gr.fa071540b829b4674f678406 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." turn=1 reply_id="gr.048cd10b9cba146de9dcbd39.reply" evidence_id="gr.140fde6a43ff960c131e752a.result" required_count=2
@carry.1.gr.f646bb87650d4551a77a4010 session.required_unit artifact=$carry.1.gr.fa071540b829b4674f678406 role=communicative_intent predicate=request argument="a copy of the invoice" budget=sentence text="I am writing to request a copy of the invoice." start=10 end=56 origin_id="gr.140fde6a43ff960c131e752a.unit.2" origin_turn=1
@carry.1.gr.ad061bd14c41d5fa90084ab7 session.required_unit artifact=$carry.1.gr.fa071540b829b4674f678406 role=audience predicate=address argument="Mira" budget=structural text="To: Mira\n\n" start=0 end=10 origin_id="gr.140fde6a43ff960c131e752a.unit.1" origin_turn=1
@revision.form.shorten sem.artifact_revision_form verb="shorten" operation=shorten
@gr.df5c0e7c515c3f2b947ba6d9 sem.artifact_request turn=$turn.input source=$shorten object=$it form=$revision.form.shorten operation=shorten
@gr.dfdc3556d06a696ef92990b6 sem.artifact_target request=$gr.df5c0e7c515c3f2b947ba6d9 span=$turn.input.span.2 selector=$gr.07e5ea78e23c706ae025212f match=any
@gr.0c1d9303bc84ebdc7e170194 sem.artifact_candidate turn=$turn.input context=$turn.context target=$gr.dfdc3556d06a696ef92990b6 artifact=$carry.1.gr.fa071540b829b4674f678406
@gr.bea1272752b1ce427ec411d5 sem.artifact_reference turn=$turn.input context=$turn.context target=$gr.dfdc3556d06a696ef92990b6 candidate=$gr.0c1d9303bc84ebdc7e170194 artifact=$carry.1.gr.fa071540b829b4674f678406
@gr.c7842762550bd8b571a1af71 plan.artifact_target_proof target=$gr.dfdc3556d06a696ef92990b6
@gr.a929283726f79149785ca135 plan.artifact_revision_binding reference=$gr.bea1272752b1ce427ec411d5 target=$gr.dfdc3556d06a696ef92990b6 source=$shorten object=$it artifact=$carry.1.gr.fa071540b829b4674f678406 operation=shorten
@gr.d5f85d900d553525a0e51dbf plan.extract_goal source=$shorten passage=$carry.1.gr.fa071540b829b4674f678406 reference=$gr.bea1272752b1ce427ec411d5 strict_reduction=true mode=exact limit=1
@gr.af292090223ac0f3e59073f8 plan.extract_step goal=$gr.d5f85d900d553525a0e51dbf passage=$carry.1.gr.fa071540b829b4674f678406 method=$method.extract mode=exact limit=1 strict_reduction=true required_unit=$carry.1.gr.ad061bd14c41d5fa90084ab7 required_unit=$carry.1.gr.f646bb87650d4551a77a4010
@gr.327a120bd2fe49294b9a7237.sentence.1 tool.source_sentence start=0 end=10 text="To: Mira\n\n" budget=structural passage=$carry.1.gr.fa071540b829b4674f678406
@gr.327a120bd2fe49294b9a7237.sentence.2 tool.source_sentence start=10 end=56 text="I am writing to request a copy of the invoice." passage=$carry.1.gr.fa071540b829b4674f678406
@gr.327a120bd2fe49294b9a7237.sentence.3 tool.source_sentence start=57 end=94 text="Thank you for considering my request." passage=$carry.1.gr.fa071540b829b4674f678406
@gr.327a120bd2fe49294b9a7237.select.selection tool.extract_selection invocation=$gr.327a120bd2fe49294b9a7237.select passage=$carry.1.gr.fa071540b829b4674f678406 mode=exact limit=1 status=extract_found strict_reduction=true span=$gr.327a120bd2fe49294b9a7237.sentence.1 span=$gr.327a120bd2fe49294b9a7237.sentence.2 score=$gr.327a120bd2fe49294b9a7237.select.score.1 score=$gr.327a120bd2fe49294b9a7237.select.score.2
@gr.327a120bd2fe49294b9a7237.select.join.result tool.extract_result selection=$gr.327a120bd2fe49294b9a7237.select.selection status=extract_found value="To: Mira\n\nI am writing to request a copy of the invoice." required_count=2
@gr.327a120bd2fe49294b9a7237.select.join.required.1 tool.extract_required_unit result=$gr.327a120bd2fe49294b9a7237.select.join.result requirement=$carry.1.gr.ad061bd14c41d5fa90084ab7 text="To: Mira\n\n" start=0 end=10
@gr.327a120bd2fe49294b9a7237.select.join.required.2 tool.extract_required_unit result=$gr.327a120bd2fe49294b9a7237.select.join.result requirement=$carry.1.gr.f646bb87650d4551a77a4010 text="I am writing to request a copy of the invoice." start=10 end=56
@gr.2ad05f95a6e0ae5c64bc4c97.reply chat.reply text="To: Mira\n\nI am writing to request a copy of the invoice." result=extract_found source=$gr.327a120bd2fe49294b9a7237.select.join.result template=$artifact_revision.found
@gr.8e921930794c4f9270d5e361 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice." turn=2 reply_id="gr.2ad05f95a6e0ae5c64bc4c97.reply" evidence_id="gr.327a120bd2fe49294b9a7237.select.join.result" required_count=2
@gr.c8acadd621416b6a7e9ea1da session.required_unit artifact=$gr.8e921930794c4f9270d5e361 role=communicative_intent predicate=request argument="a copy of the invoice" budget=sentence text="I am writing to request a copy of the invoice." start=10 end=56 origin_id="gr.140fde6a43ff960c131e752a.unit.2" origin_turn=1
@gr.a5d66add8ca489dfa7387e7d session.required_unit artifact=$gr.8e921930794c4f9270d5e361 role=audience predicate=address argument="Mira" budget=structural text="To: Mira\n\n" start=0 end=10 origin_id="gr.140fde6a43ff960c131e752a.unit.1" origin_turn=1
```

The pronoun target uses a span from the new turn. Its reference selects the carried email, whose `evidence_id` identifies the first render. The rendered template marked `To: Mira` and its trailing blank line as structural. It marked “I am writing to request a copy of the invoice.” as a sentence. The selector retains both exact units, counts one sentence, and drops the courtesy sentence. Each `tool.extract_required_unit` proves a corresponding slice of the revised reply. Session export records those offsets under the new artifact and retains both original rendering witnesses.

The runtime can retain the newest eligible frame across completed turns without relevant carry outputs. For a nonadjacent frame, `session.history_view` preserves its producing turn, the current turn and the exact member references. An exported context boundary excludes frames at or before its turn. Focus supports narrow continuations such as a possessive property question about the topic of a verified description. A carried artifact supports a typed revision when the reference can be resolved. The current policy selects one frame for these declared forms. [Conversation history and active context](rewrite-phases.md#conversation-history-and-active-context) [Reference trace](architecture.md#resolve-a-reference-before-planning) · [Revision trace](architecture.md#revise-a-delivered-text) · [Required unit schema](wire-reference.md#sessionrequired_unit)

### Verifying the revision target at the planning boundary

A revision request requires its input turn. Its target requires a selector and a lexical span. In “Shorten it” the selector is the aligned pronoun mention. In “Shorten the email” it is the vocabulary wire that licenses the name and match mode. Both paths must prove that the span belongs to the governed object on that turn. A single planning rule can then check the selected candidate, its target and its artifact, the producing turn, and the delivery evidence. A missing required field is a schema violation. Individually valid wires from different turns, different occurrences or competing candidates can pass schema validation. The join blocks execution in those cases. The artifact-revision stage fixtures exercise both failure modes alongside ordinary delivery.

### Naming the delivered artifact

In “Shorten the email”, the noun supplies an exact kind. A carried email introduces its own kind into the current turn’s semantic vocabulary when its frame is eligible. The target retains the verified lexical span, requested kind and match mode. Two different emails remain two candidates. A previously delivered letter cannot satisfy a request for the email. Conventional names can identify a missing target, and generic expressions such as “the reply” can select any unique eligible text. A quoted or modified mention still has to satisfy the revision grammar.

Before required units were introduced, kind-aware targeting raised verified references on the frozen document-revision panel from 1/9 to 6/9 with BrainVSS syntax and from 2/9 to 9/9 with controlled syntax. Both runs scored 0/9 for revisions preserving all annotated obligations. The panel scores reference resolution and revision utility separately.
