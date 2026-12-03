---
id: "tool_execution/exploration-batch/template-invocation/762883d5"
stage: "tool_execution"
family: "template-invocation"
origin: "eval/stages/document-compose-cases.mjs#tool_execution/document-compose/literal-interpolation; intervention removes tool.template_render with its dependent input closure"
inputOrder: ["directive","document","recipient","address","goal","audience","turn","passage","content","ready","document.layout.letter","document.letter.addressed","step"]
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@document.layout.letter cnl.template scope=document_layout status=literal pattern="{heading}{content}" field.heading=audience budget.heading=structural unit.heading="Dear {audience},\n\n"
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
@document.letter.addressed cnl.document_layout format=letter addressed=true address=salutation template=$document.layout.letter
@step plan.document_step ready=$ready passage=$passage content="Opening sentence.\r\nUse {object} verbatim. 💡" audience="Mira" audience_role=$audience layout=$document.letter.addressed
```

## Checks

### Forbidden

```sop
@unlicensed tool.template_result
```
