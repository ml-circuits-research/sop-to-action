---
id: "syntax_to_plan/document-grounding/additional-action"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/additional-action"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write an email to Aleks and send it using this text: The equipment arrives on Tuesday.\r\n  Keep the access road clear."
@body turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=35 marker_start=36 marker_end=51 start=53 end=117 text="The equipment arrives on Tuesday.\r\n  Keep the access road clear."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
@group syntax.coordination conjunct=$write conjunct=$send conjunction="and"
@send syntax.clause form=imperative verb="send" complement=$it
@it syntax.nominal head="it"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=email
@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient
@content plan.document_role goal=$goal role=content evidence=$body value="The equipment arrives on Tuesday.\r\n  Keep the access road clear."
@extra-clause plan.document_hole goal=$goal reason=unbound_scope evidence=$send
@extra-object plan.document_hole goal=$goal reason=unbound_scope evidence=$it
@coordination plan.document_hole goal=$goal reason=unbound_scope evidence=$group
```
