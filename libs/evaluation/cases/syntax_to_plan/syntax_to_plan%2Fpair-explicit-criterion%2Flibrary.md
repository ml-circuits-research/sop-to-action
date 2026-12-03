---
id: "syntax_to_plan/pair-explicit-criterion/library"
stage: "syntax_to_plan"
family: "pair-explicit-criterion"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-explicit-criterion/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group modifier="by mass"
@left syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
@right syntax.nominal head="Vale" dependent="Nora"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
