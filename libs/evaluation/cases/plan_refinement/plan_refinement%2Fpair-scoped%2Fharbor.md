---
id: "plan_refinement/pair-scoped/harbor"
stage: "plan_refinement"
family: "pair-scoped"
origin: "eval/stages/cases.mjs#plan_refinement/pair-scoped/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description right_label="Amelia Reed"
@method.scoped plan.method operation=lookup limit=2 relation=description
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.scoped operation=lookup label="North Harbor" relation=description limit=2
@right plan.step goal=$goal method=$method.scoped operation=lookup label="Amelia Reed" relation=description limit=2
@pair plan.pair goal=$goal left=$left right=$right
```
