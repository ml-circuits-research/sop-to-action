---
title: Semantic evidence and planning
---

# Semantic evidence and planning

For an instruction followed by its source, `sem.supplied_directive` carries the turn, passage, declared envelope, owning clause, grammatical form, verb and aligned verb occurrence. The modal form additionally binds the listener, its lexical occurrence and the modal auxiliary's occurrence. The semantic producer checks these fields together. Only the directive enters the reader. The planner separately checks the requested edit or summary, its target and constraints. [Schema, counterexamples and live chat trace](supplied-text.md)

`syntax_to_semantics` adds evidence to the current turn. `syntax_to_plan` can read that evidence alongside the original syntax. A `sem.nominal_phrase` establishes which words and edges form a nominal constituent. A `sem.reference_candidate` records a possible antecedent. A `sem.reference` or `sem.artifact_reference` records a binding under its own grammar. The planner still has to establish the requested operation, its arguments, and its scope. A task whose rules require only syntax can proceed with an empty semantic output.

The SOP schemas define fields, cardinality, and reference targets. The stage declaration specifies which wire types each interpreter can read, write internally, and publish. Graph rules specify the conditions under which one type of evidence can support another. A type-valid candidate can remain uncommitted, for example when several earlier participants could be the antecedent. [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Wire reference](wire-reference.md) · [Layer coverage](layer-coverage.md#syntax_to_semantics)

| Evidence available on a turn | What the planner can establish | When the evidence is insufficient |
| --- | --- | --- |
| A nominal and its source-aligned qualifier edges | The complete object of an eligible act | An attachment to a different predicate leaves the qualifier outside the object. |
| A mention with one or more proposed antecedents | The alternatives to retain for inspection | Competing participants leave the referent open. |
| A binding to the previous factual topic | The owner of a supported property lookup | The requested property still needs its own evidence and lookup result. |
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

Three checks have different responsibilities. The closed schema checks presence, cardinality, value type and the type of a referenced wire. The semantic producer discovers the value from syntax, aligned text, policy or session evidence. The consuming rule verifies the relationships needed for its own action. A schema-valid pointer to the wrong clause is a real counterexample. Both candidate origins require an `evidence` reference. The previous-turn branch links to a sourced description focus. The local branch links to a syntactic anchor and retains the earlier head-word span. The producing rules check the origin-specific relationships before licensing candidates for resolution. Empty candidate sets remain representable. Old saved semantic circuits need to be regenerated from syntax or supplied with the actual witnesses before use. [Schemas](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/schema/semantic) · [Mismatched site fixtures](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/stages/semantic-reference-cases.mjs)

## How “its” reaches a capital lookup

On the frozen two-turn fixture, “Describe Uruguay.” delivers a description and exports its source result as a focus on turn 1. In “What is its capital?” the lexical span at offsets [8, 11) belongs to the dependent of the nominal for *capital*. The mention, grammatical site, license, candidate, candidate set, resolution and selected reference all require the current input. The set also requires the referring span. The reference carries the numbered context frame. The property rule checks that the focus came from the immediately preceding turn and that precisely one candidate survived for this occurrence. The plan retains the reference through `property_source`. Montevideo comes from a separate capital edge. These are selected wires from the fixture run. [Replay and independently checked facts](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/discourse-reference)

```sop
@turn.context turn.context number=2
@carry.1.gr.a826f4b6ead9f9ab0411e4fe session.focus kind=description relation=description entity="Uruguay" turn=1 result_id="gr.43c6a414cf9568e0bafea904.result"
@gr.e81db8edec4d75258d4ce168 sem.mention turn=$turn.input nominal=$x2 span=$turn.input.span.3 form=$sem.forms.4 role=possessor token="its"
@gr.a30ae1e953da5d3778d55d79 sem.reference_site turn=$turn.input mention=$gr.e81db8edec4d75258d4ce168 governor=$x1 binding=possessive_role
@gr.dd9c15c1abee99d403d65621 sem.reference turn=$turn.input context=$turn.context candidate=$gr.e08eb32f76ad7d2d5118ac54 site=$gr.a30ae1e953da5d3778d55d79 mention=$gr.e81db8edec4d75258d4ce168 governor=$x1 binding=possessive_role focus=$carry.1.gr.a826f4b6ead9f9ab0411e4fe entity="Uruguay"
@gr.9253894c2180431534cfaa1f sem.candidate_set turn=$turn.input span=$turn.input.span.3 mention=$gr.e81db8edec4d75258d4ce168 candidate=$gr.e08eb32f76ad7d2d5118ac54
@gr.29eaeea50d9b8795563f9733 sem.resolution_state turn=$turn.input mention=$gr.e81db8edec4d75258d4ce168 basis=$gr.9253894c2180431534cfaa1f reference=$gr.dd9c15c1abee99d403d65621 candidate=$gr.e08eb32f76ad7d2d5118ac54 status=bound
@gr.3c4d2175860b429e726e78ec plan.goal source=$x1 context=$carry.1.gr.a826f4b6ead9f9ab0411e4fe property_source=$gr.dd9c15c1abee99d403d65621 property_nominal=$x2 relation=capital label="Uruguay"
@gr.5eb22854d3736833f9acdea9.reply chat.reply text="The capital of Uruguay is Montevideo." result=found source=$gr.3d97c60f744ba82e0d515afe template=$template.property_statement
```

Removing the turn reference fails the closed schema. Pointing it to another valid turn or swapping the referring occurrence breaks the join. Neither defect should authorize a plan. On the 13-case factual replay the independent oracle verified this complete chain in five cases. Four also had a verified property answer. The 18-case broader discourse replay had no verified factual binding.

## When the same words can name different entities

The semantic phrase retains the source wording, including a leading article. Description planning keeps the full label on the goal. Before refinement can use a shorter label, an installed SOP policy can ask the graph to resolve the two labels exactly in the same namespace. The observation records the query, status, count on each side capped at two, and the entity ID for each uniquely resolved label. An agreement can license a case-preserving alternative. A known conflict or ambiguity blocks the substitution. A literal lookup still has priority. The existing lowercase grammatical fallback can proceed with incomplete graph coverage, so its identity remains uncertain. The comparison is part of planning and can only speak for the installed graph. [Measured alias transfers](evaluation.md#identity-checks-before-removing-a-definite-article)

## Bind a lexical question

In the controlled syntax fixture for “What does kinetic energy mean?”, the lexical question policy assigns the interrogative complement to “What” and selects the subject as the definition target. The lexical alignment pass connects the question word, auxiliary and predicate to their exact source spans. The nominal assembly in `syntax_to_semantics` produces the subject constituent. Within `syntax_to_plan`, the first rule pass verifies that those parts account for the whole question and licenses the internal `sem.definition_question` wire. The next pass lowers a unique license into a `kind_definition` goal and keeps the surface constituent as its lookup label. The goal retains the evidence reference. [Question policy](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/lexical-definition.sop) · [Grounding rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/lexical-definition.sop)

## Trace a qualified request

The following wires came from a runtime replay of “Draft a formal email to Mira to request a copy of the invoice.” The replay used a hand-authored syntax override and captured the stages. The excerpts preserve the original addresses and offsets. The documentation test replays both turns and checks each displayed wire by address, type and attributes. Run `node --test test/semantic-documentation.test.mjs` to verify the excerpts. They show the full path from the requested object to delivery and omit lexical spans outside that object, other semantic facts, intermediate activations and receipts, and most installed declarations.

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
@turn.input.span.9 turn.lexical_span turn=$turn.input source=$copy field=head occurrence=1 first=9 last=9 start=42 end=46 text="copy"
@turn.input.span.10 turn.lexical_span turn=$turn.input source=$copy field=dependent occurrence=1 first=8 last=8 start=40 end=41 text="a"
@turn.input.span.11 turn.lexical_span turn=$turn.input source=$of field=marker occurrence=1 first=10 last=10 start=47 end=49 text="of"
@turn.input.span.12 turn.lexical_span turn=$turn.input source=$invoice field=head occurrence=1 first=12 last=12 start=54 end=61 text="invoice"
@turn.input.span.13 turn.lexical_span turn=$turn.input source=$invoice field=dependent occurrence=1 first=11 last=11 start=50 end=53 text="the"
@nominal.phrase.policy sem.nominal_phrase_policy marker="of" marker="for" marker="with" marker="from" marker="in" marker="on" marker="at" marker="by" marker="to" marker="about" gap="^(?:\\s*|[-‐‑])$"
@gr.4f6052c8d548442ed361b0b3.phrase.1 sem.nominal_phrase turn=$turn.input root=$copy governor=$request role=complement policy=$nominal.phrase.policy nominal=$copy nominal=$invoice relation=$of span=$turn.input.span.10 span=$turn.input.span.9 span=$turn.input.span.11 span=$turn.input.span.13 span=$turn.input.span.12 start=40 end=61 text="a copy of the invoice"
```

The inclusive word ordinals `first` and `last` locate the words in the directive. The half-open UTF-16 offsets `start` and `end` slice the original text. Span addresses reflect occurrence alignment and can appear out of word order. The phrase lists its spans in source order, so `span.10` for “a” comes before `span.9` for “copy”. `$of` connects the root `$copy` to the qualifier `$invoice`, and the full phrase equals the original substring at offsets `[40, 61)`. Where a supplied passage has been admitted, the adapter aligns syntax against the directive. A marker inside the passage therefore supplies no nominal qualifier evidence.

```sop
@register.formal_request plan.register_policy tone="formal" tone="professional" act=request format=email format=letter register=formal
@gr.6bcdf485e0057ad6f3722f70 plan.document_goal request=$turn.input clause=$draft artifact=$email format=email
@gr.b066fc0e6b4efb3b8fef8f10 plan.document_role goal=$gr.6bcdf485e0057ad6f3722f70 role=audience evidence=$audience target=$mira value="Mira"
@gr.027f06d2145bb4fedce9e1fb plan.document_role goal=$gr.6bcdf485e0057ad6f3722f70 role=tone value="formal" evidence=$email
@gr.b6cbc3ddb17ef408aa4c2e8a ground.document_object_port goal=$gr.6bcdf485e0057ad6f3722f70 act=request predicate=$request evidence=$purpose governor=$request role=complement object_source=$copy
@gr.4fd11f3dc221f26e3eef2430 plan.document_act goal=$gr.6bcdf485e0057ad6f3722f70 act=request object="a copy of the invoice" object_phrase=$gr.4f6052c8d548442ed361b0b3.phrase.1 object_qualifier_nominal=$invoice object_qualifier=$of predicate=$request evidence=$purpose object_source=$copy
@gr.5a59c64e0e2d9420a86eb438 plan.document_role goal=$gr.6bcdf485e0057ad6f3722f70 role=purpose evidence=$purpose target=$copy predicate=$request value="request a copy of the invoice"
@gr.89b22d532a7151919052feb8 plan.document_register action=$gr.4fd11f3dc221f26e3eef2430 role=$gr.027f06d2145bb4fedce9e1fb policy=$register.formal_request register=formal
@gr.6e26482699faa7528a4226cd plan.document_act_ready goal=$gr.6bcdf485e0057ad6f3722f70 action=$gr.4fd11f3dc221f26e3eef2430 format=email audience="Mira"
@document.formal.request.to cnl.template scope=document_act_layout status=composed pattern="{heading}{act_body} Thank you for considering my request." field.act_body=object budget.act_body=sentence unit.act_body="I am writing to request {object}." field.heading=audience budget.heading=structural unit.heading="To: {audience}\n\n"
@document.formal.email.to cnl.document_act_layout register=formal act=request format=email addressed=true address=recipient template=$document.formal.request.to
@gr.7859c6fcedbf6f618ffbb3cc plan.document_act_step ready=$gr.6e26482699faa7528a4226cd object="a copy of the invoice" audience="Mira" audience_role=$gr.b066fc0e6b4efb3b8fef8f10 layout=$document.formal.email.to register_source=$gr.89b22d532a7151919052feb8
@gr.b6feb172461773e6f0c382e2 tool.template_render source=$gr.7859c6fcedbf6f618ffbb3cc template=$document.formal.request.to input=$gr.7859c6fcedbf6f618ffbb3cc input=$document.formal.request.to
@gr.b6feb172461773e6f0c382e2.result tool.template_result invocation=$gr.b6feb172461773e6f0c382e2 value="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." required_count=2
@gr.b6feb172461773e6f0c382e2.unit.1 tool.template_unit result=$gr.b6feb172461773e6f0c382e2.result text="To: Mira\n\n" start=0 end=10 field=audience budget=structural
@gr.b6feb172461773e6f0c382e2.unit.2 tool.template_unit result=$gr.b6feb172461773e6f0c382e2.result text="I am writing to request a copy of the invoice." start=10 end=56 field=object budget=sentence
@gr.153289d7767379ed281f4d25.reply chat.reply text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." result=document_composed source=$gr.b6feb172461773e6f0c382e2.result template=$document.reply.composed
@gr.e8a375b078e18c2d48f98a01 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." turn=1 reply_id="gr.153289d7767379ed281f4d25.reply" evidence_id="gr.b6feb172461773e6f0c382e2.result" required_count=2
@gr.856daaa84eee625b8fc27998 session.required_unit artifact=$gr.e8a375b078e18c2d48f98a01 role=communicative_intent predicate=request argument="a copy of the invoice" budget=sentence text="I am writing to request a copy of the invoice." start=10 end=56 origin_id="gr.b6feb172461773e6f0c382e2.unit.2" origin_turn=1
@gr.617089f513886ec733e56d0f session.required_unit artifact=$gr.e8a375b078e18c2d48f98a01 role=audience predicate=address argument="Mira" budget=structural text="To: Mira\n\n" start=0 end=10 origin_id="gr.b6feb172461773e6f0c382e2.unit.1" origin_turn=1
```

The request frame produces a `ground.document_object_port` with `$request` as governor, `complement` as role, and `$copy` as object. The semantic phrase records the same governor and role, together with the policy that licensed its qualifier markers and lexical gaps. The act rule checks that the object port and phrase agree on the governor, role, and root. The resulting `plan.document_act.object_phrase` retains the matched evidence. The planner accounts for the qualifier relation and the descendant nominal as part of this object. It checks the remaining syntax for additional requirements before it produces `plan.document_act_ready`. For this supported email request, a unique tone role and the installed policy establish the formal register. Refinement retains that proof in `register_source` and selects a matching layout. The tool renders the exact object and the public reply and artifact both identify the rendered result. [Document act rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document-act.sop) · [Document scope rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document.sop) · [Qualified-object evaluation](evaluation.md#grounding-the-first-draft)

A live BrainVSS run on the same kinetic-energy question returned one reading. It assigned “kinetic energy” to the interrogative subject, but attached “What” to a separate fragment. The shared clause required by the policy was absent, so the turn stopped before lookup. In “What does expeditor mean?” the reader put the two roles on the same clause. That turn produced all eight required fields, reached the installed pack and returned a source miss. This pair distinguishes a reader attachment error from absent knowledge.

## Constraints and preferences

A guard checks eligibility at a particular stage. For example, two possible parents for the same nominal prevent a unique constituent. An unaccounted-for relation or a second action leaves a `plan.document_hole`, so a document with a hole never becomes ready. A supported tone role selects a layout only for a proved communicative act. An unsupported or conflicting tone leaves the document unavailable. Required fields catch missing or mistyped references at validation. The grounding rules also check agreement between otherwise well-typed facts. Where an object port and phrase disagree or several phrase candidates compete, the planner cannot account for the qualifier scope and no tool invocation follows. [Document register rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document-register.sop)

The program loads typed default wires from `preference_world` and `context_world` declarations. A `wire.stage_preference` specifies execution budgets such as maximum waves and firings. Other policy wires become ordinary typed stage inputs. The rules define what those policies do and how conflicts are handled.

- **An explicit turn constraint.** “Shorten it.” can use the installed one-sentence maximum when a unique prior artifact is available. “Shorten it to one sentence.” instead grounds an exact count from the turn. The explicit count suppresses the bare-default branch, and both branches require strict reduction. An unsupported count or additional constraint can yield `artifact_constraint_unsupported`. [Revision planning rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/artifact-revision.sop)
- **A policy override.** In the lookup refinement fixture, omit `preference.method.scoped` and supply `@preference.reverse plan.method_preference preferred=default over=scoped`. This changes the selected method while keeping the goal and both eligible methods fixed. Supplying both policies leaves both candidates dominated. Omitting both policies leaves both undominated. Neither case yields a unique executable step. Changing the deployed default requires changing its SOP world and recompiling the program. The ordinary session `turn()` interface offers stage capture and syntax replay. It has no general preference-setting operation or durable user-preference storage. [Method preference fixtures](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/stages/cases.mjs) · [Session and compiler](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

## What crosses a turn boundary

Lexical spans, phrase evidence, and plan wires belong to one turn. A trace address such as `turn.input.span.2` can recur on a later turn with a different meaning. Within a session, an exported `session.artifact` records the producing turn and the original reply and evidence addresses. The artifact and its `session.required_unit` wires appear with qualified carry addresses on the next turn. The artifact reference on each unit is rebased to the carried artifact. Its `origin_turn` and `origin_id` still identify the original `tool.template_unit` in that session.

The next turn in this replay was “Shorten it to one sentence.” The request's `form` identifies the policy that matched “Shorten”. A comparative such as “make it larger” must match both the verb and the modifier. Before grounding the limit, the planner checks the form against the requested operation and confirms that the source clause governs the stated object. The extract step binds the required units belonging to the carried email. The candidate and its committed reference identify the same current input and numbered context frame. The excerpt omits the mention, tool activations and ranking details. [Revision binding fields](wire-reference.md#planartifact_revision_binding)

```sop
@turn.context turn.context number=2
@carry.1.gr.e8a375b078e18c2d48f98a01 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." turn=1 reply_id="gr.153289d7767379ed281f4d25.reply" evidence_id="gr.b6feb172461773e6f0c382e2.result" required_count=2
@carry.1.gr.856daaa84eee625b8fc27998 session.required_unit artifact=$carry.1.gr.e8a375b078e18c2d48f98a01 role=communicative_intent predicate=request argument="a copy of the invoice" budget=sentence text="I am writing to request a copy of the invoice." start=10 end=56 origin_id="gr.b6feb172461773e6f0c382e2.unit.2" origin_turn=1
@carry.1.gr.617089f513886ec733e56d0f session.required_unit artifact=$carry.1.gr.e8a375b078e18c2d48f98a01 role=audience predicate=address argument="Mira" budget=structural text="To: Mira\n\n" start=0 end=10 origin_id="gr.b6feb172461773e6f0c382e2.unit.1" origin_turn=1
@revision.form.shorten sem.artifact_revision_form verb="shorten" operation=shorten
@gr.09210c03b3c4e0e4937a9eb2 sem.artifact_request turn=$turn.input source=$shorten object=$it form=$revision.form.shorten operation=shorten
@gr.f121562a78773ada081b9953 sem.artifact_target request=$gr.09210c03b3c4e0e4937a9eb2 span=$turn.input.span.2 selector=$gr.c7583565bf767448d17f88b5 match=any
@gr.eafc29addc1d82cba94511f4 sem.artifact_candidate turn=$turn.input context=$turn.context target=$gr.f121562a78773ada081b9953 artifact=$carry.1.gr.e8a375b078e18c2d48f98a01
@gr.2794b4e6374a2c30d6b3ce12 sem.artifact_reference turn=$turn.input context=$turn.context target=$gr.f121562a78773ada081b9953 candidate=$gr.eafc29addc1d82cba94511f4 artifact=$carry.1.gr.e8a375b078e18c2d48f98a01
@gr.7bd43bde9ab8d3c7853141a4 plan.artifact_target_proof target=$gr.f121562a78773ada081b9953
@gr.0172c27f9dbd1b1e92375c3b plan.artifact_revision_binding reference=$gr.2794b4e6374a2c30d6b3ce12 target=$gr.f121562a78773ada081b9953 source=$shorten object=$it artifact=$carry.1.gr.e8a375b078e18c2d48f98a01 operation=shorten
@gr.f04684a4e99f304560e7f60f plan.extract_goal source=$shorten passage=$carry.1.gr.e8a375b078e18c2d48f98a01 reference=$gr.2794b4e6374a2c30d6b3ce12 strict_reduction=true mode=exact limit=1
@gr.daf51d2256583070253762f3 plan.extract_step goal=$gr.f04684a4e99f304560e7f60f passage=$carry.1.gr.e8a375b078e18c2d48f98a01 method=$method.extract mode=exact limit=1 strict_reduction=true required_unit=$carry.1.gr.617089f513886ec733e56d0f required_unit=$carry.1.gr.856daaa84eee625b8fc27998
@gr.b0a31320aadf4b6f6a86f068.sentence.1 tool.source_sentence start=0 end=10 text="To: Mira\n\n" budget=structural passage=$carry.1.gr.e8a375b078e18c2d48f98a01
@gr.b0a31320aadf4b6f6a86f068.sentence.2 tool.source_sentence start=10 end=56 text="I am writing to request a copy of the invoice." passage=$carry.1.gr.e8a375b078e18c2d48f98a01
@gr.b0a31320aadf4b6f6a86f068.sentence.3 tool.source_sentence start=57 end=94 text="Thank you for considering my request." passage=$carry.1.gr.e8a375b078e18c2d48f98a01
@gr.b0a31320aadf4b6f6a86f068.select.selection tool.extract_selection invocation=$gr.b0a31320aadf4b6f6a86f068.select passage=$carry.1.gr.e8a375b078e18c2d48f98a01 mode=exact limit=1 status=extract_found strict_reduction=true span=$gr.b0a31320aadf4b6f6a86f068.sentence.1 span=$gr.b0a31320aadf4b6f6a86f068.sentence.2 score=$gr.b0a31320aadf4b6f6a86f068.select.score.1 score=$gr.b0a31320aadf4b6f6a86f068.select.score.2
@gr.b0a31320aadf4b6f6a86f068.select.join.result tool.extract_result selection=$gr.b0a31320aadf4b6f6a86f068.select.selection status=extract_found value="To: Mira\n\nI am writing to request a copy of the invoice." required_count=2
@gr.b0a31320aadf4b6f6a86f068.select.join.required.1 tool.extract_required_unit result=$gr.b0a31320aadf4b6f6a86f068.select.join.result requirement=$carry.1.gr.617089f513886ec733e56d0f text="To: Mira\n\n" start=0 end=10
@gr.b0a31320aadf4b6f6a86f068.select.join.required.2 tool.extract_required_unit result=$gr.b0a31320aadf4b6f6a86f068.select.join.result requirement=$carry.1.gr.856daaa84eee625b8fc27998 text="I am writing to request a copy of the invoice." start=10 end=56
@gr.b84a73db42e07a0838783fcc.reply chat.reply text="To: Mira\n\nI am writing to request a copy of the invoice." result=extract_found source=$gr.b0a31320aadf4b6f6a86f068.select.join.result template=$artifact_revision.found
@gr.7d3d5f402190276c45291231 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice." turn=2 reply_id="gr.b84a73db42e07a0838783fcc.reply" evidence_id="gr.b0a31320aadf4b6f6a86f068.select.join.result" required_count=2
@gr.7a48c3e132c85e1607efb337 session.required_unit artifact=$gr.7d3d5f402190276c45291231 role=communicative_intent predicate=request argument="a copy of the invoice" budget=sentence text="I am writing to request a copy of the invoice." start=10 end=56 origin_id="gr.b6feb172461773e6f0c382e2.unit.2" origin_turn=1
@gr.5344e650ee3bda90aa97279b session.required_unit artifact=$gr.7d3d5f402190276c45291231 role=audience predicate=address argument="Mira" budget=structural text="To: Mira\n\n" start=0 end=10 origin_id="gr.b6feb172461773e6f0c382e2.unit.1" origin_turn=1
```

The pronoun target uses a span from the new turn. Its reference selects the carried email, whose `evidence_id` identifies the first render. The rendered template marked `To: Mira` and its trailing blank line as structural. It marked “I am writing to request a copy of the invoice.” as a sentence. The selector retains both exact units, counts one sentence, and drops the courtesy sentence. Each `tool.extract_required_unit` proves a corresponding slice of the revised reply. Session export records those offsets under the new artifact and retains both original rendering witnesses.

The runtime carries declared `session.focus`, `session.artifact` and `session.required_unit` outputs into the next turn and replaces that frame on the next completed turn. A rejected or interrupted turn leaves the previous frame available. Focus supports narrow continuations such as a possessive property question about the topic of a preceding verified description. A carried artifact supports a typed revision when the reference can be resolved. A general conversation history, arbitrary earlier-artifact selection, and persistent personal preferences require additional mechanisms. [Reference trace](architecture.md#resolve-a-reference-before-planning) · [Revision trace](architecture.md#revise-a-delivered-text) · [Required unit schema](wire-reference.md#sessionrequired_unit)

### Verifying the revision target at the planning boundary

A revision request requires its input turn. Its target requires a selector and a lexical span. In “Shorten it” the selector is the aligned pronoun mention. In “Shorten the email” it is the vocabulary wire that licenses the name and match mode. Both paths must prove that the span belongs to the governed object on that turn. A single planning rule can then check the selected candidate, its target and its artifact, the producing turn, and the delivery evidence. A missing required field is a schema violation. Individually valid wires from different turns, different occurrences or competing candidates can pass schema validation. The join blocks execution in those cases. The artifact-revision stage fixtures exercise both failure modes alongside ordinary delivery.

### Naming the delivered artifact

In “Shorten the email”, the noun supplies an exact kind. A delivered email introduces its own kind into the next turn’s semantic vocabulary. The target retains the verified lexical span, requested kind and match mode. Two different emails remain two candidates. A previously delivered letter cannot satisfy a request for the email. Conventional names can identify a missing target, and generic expressions such as “the reply” can select any unique eligible text. A quoted or modified mention still has to satisfy the revision grammar.

Before required units were introduced, kind-aware targeting raised verified references on the frozen document-revision panel from 1/9 to 6/9 with BrainVSS syntax and from 2/9 to 9/9 with controlled syntax. Both runs scored 0/9 for revisions preserving all annotated obligations. The panel scores reference resolution and revision utility separately.

## Next semantic experiments, in order

1. **Measure which semantic evidence is still missing before a goal.** On the four mixed replays, 801 of the 967 turns with no plan already emitted semantic evidence. Sample these turns by request family and annotate the intended operation, governed argument, source span and scope before inspecting proposed rules. Preserve whether a field is explicit, inferred from an identified earlier delivery, ambiguous, or genuinely absent. Score each argument and the complete frame separately. Hold out entire conversation families, include quoted requests and competing arguments, and measure false plans as well as correct ones. Promote a reusable request-frame type only when its required fields and joins improve held-out planning and delivery. This experiment is proposed.
2. **Ground obligations in supplied prose and validate paraphrases.** Extractive shortening already preserves the required request and addressee from composed drafts. Supplied prose needs evidence that identifies its essential content. Abstractive rewriting needs a way to verify that a paraphrase still performs the same act with the same arguments. Test each path against removable details, essential details, and infeasible length constraints. Score obligation preservation, length compliance, and false claims of completion independently.
3. **Resolve scope over time.** Give a conversation preference a source, key, value, scope and issuing turn. Test the same request under a default, an explicit session choice, a later replacement for the same key, a one-turn override and a conflicting hard constraint. Check the effective preference, the reason for its precedence, expiry and the actual tool result. A scoped preference should never supply a missing fact or cancel an explicit requirement. Durable session preference replacement is proposed work.
4. **Compare candidate readings at the first failed attachment.** Keep reader alternatives for the same text and ask which readings support a complete semantic object and a well-typed plan. Include cases where multiple readings remain consistent and cases where none contains the correct attachment. Score presence of the correct reading, selection given presence, abstention, and final delivery separately. The 9/12 exact attachments give the current first-reading baseline on the qualified-object panel. Use previously unseen conversation families for a transfer claim.

For the independent experiments on inducing and compressing rewrite rules, see [rule compression and its acceptance tests](learning-rules.md#prioritized-compression-experiments).
