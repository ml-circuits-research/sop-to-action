---
id: "plan_refinement/pair-scoped/library"
stage: "plan_refinement"
family: "pair-scoped"
origin: "eval/stages/cases.mjs#plan_refinement/pair-scoped/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded right_label="Nora Vale"
@method.scoped plan.method operation=lookup limit=2 relation=founded
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.scoped operation=lookup label="Maple Street Public Library" relation=founded limit=2
@right plan.step goal=$goal method=$method.scoped operation=lookup label="Nora Vale" relation=founded limit=2
@pair plan.pair goal=$goal left=$left right=$right
```
