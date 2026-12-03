---
id: "syntax_to_plan/nominal-reference/fused-demonstrative-in-criterion-pair"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/fused-demonstrative-in-criterion-pair"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare that person and Portugal by country."
@clause syntax.clause form=imperative verb="Compare" complement=$operands
@left syntax.nominal head="that person"
@right syntax.nominal head="Portugal"
@operands syntax.coordination conjunction="and" conjunct=$left conjunct=$right
@by syntax.relation from=$clause to=$criterion marker="by"
@criterion syntax.nominal head="country"
```

## Result

### Variant 1

```sop
# empty
```
