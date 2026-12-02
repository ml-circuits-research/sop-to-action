---
title: Semantic evidence and planning
---

# Semantic evidence and planning

`syntax_to_semantics` adds evidence to the current turn. `syntax_to_plan` can read that evidence alongside the original syntax. A `sem.nominal_phrase` establishes which words and edges form a nominal constituent. A `sem.reference_candidate` records a possible antecedent. A `sem.reference` or `sem.artifact_reference` records a binding under its own grammar. The planner still has to establish the requested operation, its arguments, and its scope. A task whose rules require only syntax can proceed with an empty semantic output.

The SOP schemas define fields, cardinality, and reference targets. The stage declaration specifies which wire types each interpreter can read, write internally, and publish. Graph rules specify the conditions under which one type of evidence can support another. A type-valid candidate can remain uncommitted, for example when several earlier participants could be the antecedent. [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Wire reference](wire-reference.md) · [Layer coverage](layer-coverage.md#syntax_to_semantics)

| Evidence available on a turn | What the planner can establish | When the evidence is insufficient |
| --- | --- | --- |
| A nominal and its source-aligned qualifier edges | The complete object of an eligible act | An attachment to a different predicate leaves the qualifier outside the object. |
| A mention with one or more proposed antecedents | The alternatives to retain for inspection | Competing participants leave the referent open. |
| A binding to the previous factual topic | The owner of a supported property lookup | The requested property still needs its own evidence and lookup result. |
| A binding to the preceding delivered artifact | The source of a revision | An unsupported revision or unsatisfied length constraint can still block delivery. |

## Trace a qualified request

The following wires were captured at revision `dd94427` in a runtime replay of “Draft a formal email to Mira to request a copy of the invoice.” The replay used a hand-authored syntax override and captured the stages. The excerpts preserve the original addresses and offsets. They show the full path from the requested object to delivery and omit lexical spans outside that object, other semantic facts, intermediate activations and receipts, and most installed declarations.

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
@gr.4f6052c8d548442ed361b0b3.phrase.1 sem.nominal_phrase turn=$turn.input root=$copy nominal=$copy nominal=$invoice relation=$of span=$turn.input.span.10 span=$turn.input.span.9 span=$turn.input.span.11 span=$turn.input.span.13 span=$turn.input.span.12 start=40 end=61 text="a copy of the invoice"
```

The inclusive word ordinals `first` and `last` locate the words in the directive. The half-open UTF-16 offsets `start` and `end` slice the original text. Span addresses reflect occurrence alignment and can appear out of word order. The phrase lists its spans in source order, so `span.10` for “a” comes before `span.9` for “copy”. `$of` connects the root `$copy` to the qualifier `$invoice`, and the full phrase equals the original substring at offsets `[40, 61)`. Where a supplied passage has been admitted, the adapter aligns syntax against the directive. A marker inside the passage therefore supplies no nominal qualifier evidence.

```sop
@register.formal_request plan.register_policy tone="formal" tone="professional" act=request format=email format=letter register=formal
@document.formal.request.to cnl.template scope=document_act_layout status=composed pattern="To: {audience}\n\nI am writing to request {object}. Thank you for considering my request."
@document.formal.email.to cnl.document_act_layout register=formal act=request format=email addressed=true address=recipient template=$document.formal.request.to
@gr.6bcdf485e0057ad6f3722f70 plan.document_goal request=$turn.input clause=$draft artifact=$email format=email
@gr.b066fc0e6b4efb3b8fef8f10 plan.document_role goal=$gr.6bcdf485e0057ad6f3722f70 role=audience evidence=$audience target=$mira value="Mira"
@gr.027f06d2145bb4fedce9e1fb plan.document_role goal=$gr.6bcdf485e0057ad6f3722f70 role=tone value="formal" evidence=$email
@gr.5a59c64e0e2d9420a86eb438 plan.document_role goal=$gr.6bcdf485e0057ad6f3722f70 role=purpose evidence=$purpose target=$copy predicate=$request value="request a copy of the invoice"
@gr.9306db78805b974fc0fd0753 plan.document_act goal=$gr.6bcdf485e0057ad6f3722f70 act=request object="a copy of the invoice" object_phrase=$gr.4f6052c8d548442ed361b0b3.phrase.1 object_qualifier_nominal=$invoice object_qualifier=$of predicate=$request evidence=$purpose object_source=$copy
@gr.04c32dd5db0b574cb15078f8 plan.document_register action=$gr.9306db78805b974fc0fd0753 role=$gr.027f06d2145bb4fedce9e1fb policy=$register.formal_request register=formal
@gr.d5b3ae612f561c13bc454a19 plan.document_act_ready goal=$gr.6bcdf485e0057ad6f3722f70 action=$gr.9306db78805b974fc0fd0753 format=email audience="Mira"
@gr.881d8b86de454ca0fda7f319 plan.document_act_step ready=$gr.d5b3ae612f561c13bc454a19 object="a copy of the invoice" audience="Mira" audience_role=$gr.b066fc0e6b4efb3b8fef8f10 layout=$document.formal.email.to register_source=$gr.04c32dd5db0b574cb15078f8
@gr.bd2af5017f2f29bf9697d1a1 tool.template_render source=$gr.881d8b86de454ca0fda7f319 template=$document.formal.request.to input=$gr.881d8b86de454ca0fda7f319 input=$document.formal.request.to
@gr.bd2af5017f2f29bf9697d1a1.result tool.template_result invocation=$gr.bd2af5017f2f29bf9697d1a1 value="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request."
@gr.153289d7767379ed281f4d25.reply chat.reply text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." result=document_composed source=$gr.bd2af5017f2f29bf9697d1a1.result template=$document.reply.composed
@gr.09916bf7affe8bb40129aa47 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." turn=1 reply_id="gr.153289d7767379ed281f4d25.reply" evidence_id="gr.bd2af5017f2f29bf9697d1a1.result"
```

The request frame links the nonfinite predicate to `$copy`, and `plan.document_act.object_phrase` links the act to the semantic evidence. The planner accounts for the qualifier relation and the descendant nominal as part of this object. It checks the remaining syntax for additional requirements before it produces `plan.document_act_ready`. For this supported email request, a unique tone role and the installed policy establish the formal register. Refinement retains that proof in `register_source` and selects a matching layout. The tool renders the exact object and the public reply and artifact both identify the rendered result. [Document act rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document-act.sop) · [Document scope rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document.sop) · [Qualified-object evaluation](evaluation.md#grounding-the-first-draft)

## Constraints and preferences

A guard checks eligibility at a particular stage. For example, two possible parents for the same nominal prevent a unique constituent. An unaccounted-for relation or a second action leaves a `plan.document_hole`, so a document with a hole never becomes ready. A supported tone role selects a layout only for a proved communicative act. An unsupported or conflicting tone leaves the document unavailable. The register policy does not supply missing content or clear a scope hole. [Document register rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document-register.sop)

The program loads typed default wires from `preference_world` and `context_world` declarations. A `wire.stage_preference` specifies execution budgets such as maximum waves and firings. Other policy wires become ordinary typed stage inputs. The rules define what those policies do and how conflicts are handled.

- **An explicit turn constraint.** “Shorten it.” can use the installed one-sentence maximum when a unique prior artifact is available. “Shorten it to one sentence.” instead grounds an exact count from the turn. The explicit count suppresses the bare-default branch, and both branches require strict reduction. An unsupported count or additional constraint can yield `artifact_constraint_unsupported`. [Revision planning rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/artifact-revision.sop)
- **A policy override.** In the lookup refinement fixture, omit `preference.method.scoped` and supply `@preference.reverse plan.method_preference preferred=default over=scoped`. This changes the selected method while keeping the goal and both eligible methods fixed. Supplying both policies leaves both candidates dominated. Omitting both policies leaves both undominated. Neither case yields a unique executable step. Changing the deployed default requires changing its SOP world and recompiling the program. The ordinary session `turn()` interface offers stage capture and syntax replay. It has no general preference-setting operation or durable user-preference storage. [Method preference fixtures](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/stages/cases.mjs) · [Session and compiler](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

## What crosses a turn boundary

Lexical spans, phrase evidence, and plan wires belong to one turn. A trace address such as `turn.input.span.2` can recur on a later turn with a different meaning. Within a session, an exported `session.artifact` records the producing turn and the original reply and evidence addresses. It appears in the next turn at a qualified carry address. The pair of producing turn and original local address identifies the original evidence in that session.

The next turn in this replay was “Shorten it to one sentence.” These wires show its target, reference and extract goal. The preceding request wire, candidate, and mention are omitted.

```sop
@gr.57e0184ce2f4a8e376534ec9 sem.artifact_target request=$gr.e72d957dbdbc00e3e1d470bc span=$turn.input.span.2 mention=$gr.c7583565bf767448d17f88b5
@gr.a7673c51cbdda6e8dbb1e4a6 sem.artifact_reference target=$gr.57e0184ce2f4a8e376534ec9 candidate=$gr.a1a01a34d9747b14524b41a4 artifact=$carry.1.gr.09916bf7affe8bb40129aa47
@gr.fb25e58a9d647e330ce82966 plan.extract_goal source=$shorten passage=$carry.1.gr.09916bf7affe8bb40129aa47 reference=$gr.a7673c51cbdda6e8dbb1e4a6 strict_reduction=true mode=exact limit=1
@carry.1.gr.09916bf7affe8bb40129aa47 session.artifact kind=email text="To: Mira\n\nI am writing to request a copy of the invoice. Thank you for considering my request." turn=1 reply_id="gr.153289d7767379ed281f4d25.reply" evidence_id="gr.bd2af5017f2f29bf9697d1a1.result"
```

The pronoun target uses the new turn’s span. The reference points across turns through the carried artifact, whose `evidence_id` still identifies the first turn’s rendering. The extract operation returned “Thank you for considering my request.” This meets the count and preserves an original sentence. The omission of the requested object illustrates the limit of sentence extraction as document revision.

The runtime carries declared `session.focus` and `session.artifact` outputs into the next turn and replaces that frame on the next completed turn. A rejected or interrupted turn leaves the previous frame available. Focus supports narrow continuations such as a possessive property question about the topic of a preceding verified description. A carried artifact supports a typed revision when the reference can be resolved. A general conversation history, arbitrary earlier-artifact selection, and persistent personal preferences require additional mechanisms. [Reference trace](architecture.md#resolve-a-reference-before-planning) · [Revision trace](architecture.md#revise-a-delivered-text) · [Session export schema](wire-reference.md#sessionartifact)
