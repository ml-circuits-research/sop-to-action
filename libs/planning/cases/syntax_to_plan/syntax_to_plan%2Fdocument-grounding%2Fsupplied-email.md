---
id: "syntax_to_plan/document-grounding/supplied-email"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/supplied-email"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write an email to Aleks using this text: The equipment arrives on Tuesday.\r\n  Keep the access road clear."
@body turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=23 marker_start=24 marker_end=39 start=41 end=105 text="The equipment arrives on Tuesday.\r\n  Keep the access road clear."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=email
@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient
@content plan.document_role goal=$goal role=content evidence=$body value="The equipment arrives on Tuesday.\r\n  Keep the access road clear."
@ready plan.document_ready goal=$goal format=email audience="Aleks" content_role=$content content="The equipment arrives on Tuesday.\r\n  Keep the access road clear."
```
