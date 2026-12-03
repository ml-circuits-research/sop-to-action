---
id: "syntax_to_plan/undeclared-criterion/undeclared"
stage: "syntax_to_plan"
family: "undeclared-criterion"
origin: "eval/stages/cases.mjs#syntax_to_plan/undeclared-criterion/undeclared"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Crossing" dependent="Alder"
@right syntax.nominal head="Landing" dependent="Birch"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
@qualifier syntax.relation from=$clause to=$criterion marker="by"
@criterion syntax.nominal head="elevation"
```

## Result

### Variant 1

```sop
# empty
```
