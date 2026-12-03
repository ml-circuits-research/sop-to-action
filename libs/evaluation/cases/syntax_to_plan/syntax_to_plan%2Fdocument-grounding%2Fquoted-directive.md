---
id: "syntax_to_plan/document-grounding/quoted-directive"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/quoted-directive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="“Write an email to Aleks.”"
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
```

## Result

### Variant 1

```sop
# empty
```
