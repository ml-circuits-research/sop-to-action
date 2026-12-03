---
id: "syntax_to_plan/pair-third-operand/station"
stage: "syntax_to_plan"
family: "pair-third-operand"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-third-operand/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Station" dependent="Alder" dependent="Research"
@right syntax.nominal head="Finch" dependent="Jonah"
@extra syntax.nominal head="Mercury"
@group syntax.coordination conjunct=$left conjunct=$right conjunct=$extra conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
