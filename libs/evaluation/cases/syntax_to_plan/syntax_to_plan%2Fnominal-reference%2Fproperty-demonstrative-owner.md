---
id: "syntax_to_plan/nominal-reference/property-demonstrative-owner"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/property-demonstrative-owner"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is the capital of this country?"
@clause syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal head="capital" dependent="the"
@owner syntax.nominal head="country" dependent="this"
@of syntax.relation from=$property to=$owner marker="of"
```

## Result

### Variant 1

```sop
# empty
```
