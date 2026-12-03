---
id: "plan_refinement/pair-scoped/museum"
stage: "plan_refinement"
family: "pair-scoped"
origin: "eval/stages/cases.mjs#plan_refinement/pair-scoped/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded right_label="Theo Price"
@method.scoped plan.method operation=lookup limit=2 relation=founded
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.scoped operation=lookup label="River History Museum" relation=founded limit=2
@right plan.step goal=$goal method=$method.scoped operation=lookup label="Theo Price" relation=founded limit=2
@pair plan.pair goal=$goal left=$left right=$right
```
