---
id: "syntax_to_plan/document-grounding/infinitival-request"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/infinitival-request"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write an email to Aleks to request a replacement."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
@purpose syntax.relation marker="to" from=$write to=$ask
@ask syntax.clause form=nonfinite verb="request" complement=$requested
@requested syntax.nominal head="replacement" dependent="a"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=email
@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient
@act plan.document_act goal=$goal act=request object="a replacement" predicate=$ask evidence=$purpose object_source=$requested
@act-role plan.document_role goal=$goal role=purpose evidence=$purpose target=$requested predicate=$ask value="request a replacement"
@act-ready plan.document_act_ready goal=$goal action=$act format=email audience="Aleks"
```
