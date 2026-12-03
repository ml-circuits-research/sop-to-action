---
id: "syntax_to_plan/nominal-reference/property-owner-with-personal-possessive"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/property-owner-with-personal-possessive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Could you tell us the capital of your country?"
@clause syntax.clause form=interrogative auxiliary="Could" verb="tell" subject=$listener complement=$recipient complement=$property
@listener syntax.nominal head="you"
@recipient syntax.nominal head="us"
@property syntax.nominal head="capital" dependent="the"
@owner syntax.nominal head="country" dependent="your"
@of syntax.relation from=$property to=$owner marker="of"
```

## Result

### Variant 1

```sop
# empty
```
