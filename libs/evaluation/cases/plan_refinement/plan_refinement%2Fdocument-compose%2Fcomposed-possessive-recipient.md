---
id: "plan_refinement/document-compose/composed-possessive-recipient"
stage: "plan_refinement"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#plan_refinement/document-compose/composed-possessive-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@directive syntax.clause form=imperative verb="Draft" complement=$document
@document syntax.nominal dependent="a" head="letter"
@recipient syntax.nominal dependent="my" head="manager"
@address syntax.relation marker="to" from=$directive to=$recipient
@goal plan.document_goal request=$turn clause=$directive artifact=$document format=letter
@audience plan.document_role goal=$goal role=audience value="my manager" evidence=$address target=$recipient
@turn turn.input text="Draft a letter to my manager to request the agenda."
@predicate syntax.clause form=nonfinite verb="request" complement=$object
@purpose syntax.relation marker="to" from=$directive to=$predicate
@object syntax.nominal dependent="the" head="agenda"
@action plan.document_act goal=$goal act=request object="the agenda" predicate=$predicate evidence=$purpose object_source=$object
@ready plan.document_act_ready goal=$goal action=$action format=letter audience="my manager"
```

## Result

### Variant 1

```sop
@step plan.document_act_step ready=$ready object="the agenda" audience="my manager" audience_role=$audience layout=$document.request.letter.recipient
```
