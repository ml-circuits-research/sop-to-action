---
id: "syntax_to_plan/pair-third-operand/greenhouse"
stage: "syntax_to_plan"
family: "pair-third-operand"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-third-operand/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Greenhouse" dependent="East-Side"
@right syntax.nominal head="Lloyd" dependent="Samira"
@extra syntax.nominal head="Mercury"
@group syntax.coordination conjunct=$left conjunct=$right conjunct=$extra conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
