---
id: "plan_refinement/pair-scoped/station"
stage: "plan_refinement"
family: "pair-scoped"
origin: "eval/stages/cases.mjs#plan_refinement/pair-scoped/station"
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
@method.scoped plan.method operation=lookup limit=2 relation=coordinates
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.scoped operation=lookup label="Alder Research Station" relation=coordinates limit=2
@right plan.step goal=$goal method=$method.scoped operation=lookup label="Jonah Finch" relation=coordinates limit=2
@pair plan.pair goal=$goal left=$left right=$right
```
