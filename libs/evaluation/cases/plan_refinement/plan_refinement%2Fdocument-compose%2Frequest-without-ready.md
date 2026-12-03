---
id: "plan_refinement/document-compose/request-without-ready"
stage: "plan_refinement"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#plan_refinement/document-compose/request-without-ready"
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
@recipient syntax.nominal head="Mira"
@address syntax.relation marker="to" from=$directive to=$recipient
@goal plan.document_goal request=$turn clause=$directive artifact=$document format=letter
@audience plan.document_role goal=$goal role=audience value="Mira" evidence=$address target=$recipient
@turn turn.input text="Draft a letter to Mira to request the agenda."
@predicate syntax.clause form=nonfinite verb="request" complement=$object
@purpose syntax.relation marker="to" from=$directive to=$predicate
@object syntax.nominal dependent="the" head="agenda"
@action plan.document_act goal=$goal act=request object="the agenda" predicate=$predicate evidence=$purpose object_source=$object
```

## Result

### Variant 1

```sop
# empty
```
