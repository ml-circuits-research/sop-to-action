---
id: "syntax_to_plan/pair-explicit-criterion/station"
stage: "syntax_to_plan"
family: "pair-explicit-criterion"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-explicit-criterion/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group modifier="by mass"
@left syntax.nominal head="Station" dependent="Alder" dependent="Research"
@right syntax.nominal head="Finch" dependent="Jonah"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
