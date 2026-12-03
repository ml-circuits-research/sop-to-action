---
id: "syntax_to_plan/document-grounding/infinitival-purpose"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/infinitival-purpose"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a letter to welcome the delegates."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="letter" dependent="a"
@to-purpose syntax.relation marker="to" from=$document to=$welcome
@welcome syntax.clause form=nonfinite verb="welcome" complement=$target
@target syntax.nominal head="delegates" dependent="the"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=letter
@purpose plan.document_role goal=$goal role=purpose value="to welcome the delegates" evidence=$to-purpose target=$target predicate=$welcome
@missing plan.document_hole goal=$goal reason=missing_content
@purpose-hole plan.document_hole goal=$goal reason=unverified_purpose evidence=$purpose
```
