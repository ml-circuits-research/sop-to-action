---
id: "plan_refinement/pair-fallback/station"
stage: "plan_refinement"
family: "pair-fallback"
origin: "eval/stages/cases.mjs#plan_refinement/pair-fallback/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates right_label="Jonah Finch"
@method.scoped plan.method operation=lookup limit=2 relation=population
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Jonah Finch" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
```
