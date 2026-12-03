---
id: "syntax_to_plan/pair-coordination/station"
stage: "syntax_to_plan"
family: "pair-coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-coordination/station"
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
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="Alder Research Station" relation=description right_label="Jonah Finch"
```
