---
id: "plan_refinement/pair-same-label/library"
stage: "plan_refinement"
family: "pair-same-label"
origin: "eval/stages/cases.mjs#plan_refinement/pair-same-label/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded right_label="Maple Street Public Library"
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
```
