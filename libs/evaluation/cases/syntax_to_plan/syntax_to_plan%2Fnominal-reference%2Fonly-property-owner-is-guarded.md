---
id: "syntax_to_plan/nominal-reference/only-property-owner-is-guarded"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/only-property-owner-is-guarded"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Could you tell us the capital of it?"
@clause syntax.clause form=interrogative auxiliary="Could" verb="tell" subject=$listener complement=$recipient complement=$property
@listener syntax.nominal head="you"
@recipient syntax.nominal head="us"
@property syntax.nominal head="capital" dependent="the"
@owner syntax.nominal head="it"
@of syntax.relation from=$property to=$owner marker="of"
```

## Result

### Variant 1

```sop
# empty
```
