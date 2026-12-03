---
id: "syntax_to_plan/document-grounding/requested-tone"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/requested-tone"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a professional email to Aleks."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="a" dependent="professional"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=email
@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient
@tone plan.document_role goal=$goal role=tone value="professional" evidence=$document
@missing plan.document_hole goal=$goal reason=missing_content
@tone-hole plan.document_hole goal=$goal reason=unsupported_tone evidence=$tone
```
