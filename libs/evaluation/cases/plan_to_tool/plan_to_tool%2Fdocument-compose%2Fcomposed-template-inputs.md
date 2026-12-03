---
id: "plan_to_tool/document-compose/composed-template-inputs"
stage: "plan_to_tool"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#plan_to_tool/document-compose/composed-template-inputs"
inputOrder: ["directive","document","recipient","address","goal","audience","turn","predicate","purpose","object","action","ready","document.request.correspondence.dear","document.request.letter.addressed","step"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@document.request.correspondence.dear cnl.template scope=document_act_layout status=composed pattern="{heading}{act_body}" field.act_body=object budget.act_body=sentence unit.act_body="I am writing to request {object}." field.heading=audience budget.heading=structural unit.heading="Dear {audience},\n\n"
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
@ready plan.document_act_ready goal=$goal action=$action format=letter audience="Mira"
@document.request.letter.addressed cnl.document_act_layout act=request format=letter addressed=true address=salutation template=$document.request.correspondence.dear
@step plan.document_act_step ready=$ready object="the agenda" audience="Mira" audience_role=$audience layout=$document.request.letter.addressed
```

## Result

### Variant 1

```sop
@call tool.template_render source=$step template=$document.request.correspondence.dear input=$step input=$document.request.correspondence.dear
```
