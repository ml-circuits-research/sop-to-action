---
id: "syntax_to_plan/pair-coordination/greenhouse"
stage: "syntax_to_plan"
family: "pair-coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-coordination/greenhouse"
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
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=description right_label="Samira Lloyd"
```
