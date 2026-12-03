---
id: "session_export/document-compose/literal-artifact"
stage: "session_export"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#session_export/document-compose/literal-artifact"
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
@turn turn.input text="Draft a letter to Mira with this body: Opening sentence.\r\nUse {object} verbatim. 💡"
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=22 marker_start=23 marker_end=37 start=39 end=83 text="Opening sentence.\r\nUse {object} verbatim. 💡"
@content plan.document_role goal=$goal role=content evidence=$passage value="Opening sentence.\r\nUse {object} verbatim. 💡"
@ready plan.document_ready goal=$goal format=letter audience="Mira" content_role=$content content="Opening sentence.\r\nUse {object} verbatim. 💡"
@document.layout.letter cnl.template scope=document_layout status=literal pattern="{heading}{content}" field.heading=audience budget.heading=structural unit.heading="Dear {audience},\n\n"
@document.letter.addressed cnl.document_layout format=letter addressed=true address=salutation template=$document.layout.letter
@step plan.document_step ready=$ready passage=$passage content="Opening sentence.\r\nUse {object} verbatim. 💡" audience="Mira" audience_role=$audience layout=$document.letter.addressed
@call tool.template_render source=$step template=$document.layout.letter input=$step input=$document.layout.letter
@result tool.template_result invocation=$call value="Dear Mira,\n\nOpening sentence.\r\nUse {object} verbatim. 💡" required_count=1
@call.unit.1 tool.template_unit result=$result field=audience budget=structural start=0 end=12 text="Dear Mira,\n\n"
@document.reply.literal cnl.template scope=document status=document_literal pattern="{value}"
@reply chat.reply text="Dear Mira,\n\nOpening sentence.\r\nUse {object} verbatim. 💡" result=document_literal source=$result template=$document.reply.literal
@turn.context turn.context number=1
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=letter text="Dear Mira,\n\nOpening sentence.\r\nUse {object} verbatim. 💡" turn=1 reply_id="reply" evidence_id="result" required_count=1
@address_unit session.required_unit artifact=$artifact role=audience predicate=address argument="Mira" budget=structural start=0 end=12 text="Dear Mira,\n\n" origin_id="call.unit.1" origin_turn=1
```
