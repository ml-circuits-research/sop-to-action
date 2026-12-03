---
id: "syntax_to_plan/nominal-reference/pronoun-in-marked-criterion-pair"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/pronoun-in-marked-criterion-pair"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare Portugal with her by country."
@clause syntax.clause form=imperative verb="Compare" complement=$left
@left syntax.nominal head="Portugal"
@right syntax.nominal head="her"
@with syntax.relation from=$left to=$right marker="with"
@by syntax.relation from=$clause to=$criterion marker="by"
@criterion syntax.nominal head="country"
```

## Result

### Variant 1

```sop
# empty
```
