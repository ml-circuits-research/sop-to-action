---
id: "session_export/document-compose/composed-artifact"
stage: "session_export"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#session_export/document-compose/composed-artifact"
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
@ready plan.document_act_ready goal=$goal action=$action format=letter audience="Mira"
@document.request.correspondence.dear cnl.template scope=document_act_layout status=composed pattern="{heading}{act_body}" field.act_body=object budget.act_body=sentence unit.act_body="I am writing to request {object}." field.heading=audience budget.heading=structural unit.heading="Dear {audience},\n\n"
@document.request.letter.addressed cnl.document_act_layout act=request format=letter addressed=true address=salutation template=$document.request.correspondence.dear
@step plan.document_act_step ready=$ready object="the agenda" audience="Mira" audience_role=$audience layout=$document.request.letter.addressed
@call tool.template_render source=$step template=$document.request.correspondence.dear input=$step input=$document.request.correspondence.dear
@result tool.template_result invocation=$call value="Dear Mira,\n\nI am writing to request the agenda." required_count=2
@call.unit.1 tool.template_unit result=$result field=audience budget=structural start=0 end=12 text="Dear Mira,\n\n"
@call.unit.2 tool.template_unit result=$result field=object budget=sentence start=12 end=47 text="I am writing to request the agenda."
@document.reply.composed cnl.template scope=document status=document_composed pattern="{value}"
@reply chat.reply text="Dear Mira,\n\nI am writing to request the agenda." result=document_composed source=$result template=$document.reply.composed
@turn.context turn.context number=1
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=letter text="Dear Mira,\n\nI am writing to request the agenda." turn=1 reply_id="reply" evidence_id="result" required_count=2
@address_unit session.required_unit artifact=$artifact role=audience predicate=address argument="Mira" budget=structural start=0 end=12 text="Dear Mira,\n\n" origin_id="call.unit.1" origin_turn=1
@act_unit session.required_unit artifact=$artifact role=communicative_intent predicate=request argument="the agenda" budget=sentence start=12 end=47 text="I am writing to request the agenda." origin_id="call.unit.2" origin_turn=1
```
