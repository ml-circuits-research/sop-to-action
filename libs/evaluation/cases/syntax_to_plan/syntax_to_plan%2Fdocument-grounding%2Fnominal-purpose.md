---
id: "syntax_to_plan/document-grounding/nominal-purpose"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/nominal-purpose"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Draft a post about the new opening."
@write syntax.clause form=imperative verb="Draft" complement=$document
@document syntax.nominal head="post" dependent="a"
@about syntax.relation marker="about" from=$write to=$topic
@topic syntax.nominal head="opening" dependent="the" dependent="new"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=post
@purpose plan.document_role goal=$goal role=purpose value="the new opening" evidence=$about target=$topic
@missing plan.document_hole goal=$goal reason=missing_content
@purpose-hole plan.document_hole goal=$goal reason=unverified_purpose evidence=$purpose
```
