---
id: "plan_refinement/pair-scoped/oak"
stage: "plan_refinement"
family: "pair-scoped"
origin: "eval/stages/cases.mjs#plan_refinement/pair-scoped/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
@method.scoped plan.method operation=lookup limit=2 relation=description
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.scoped operation=lookup label="Oak" relation=description limit=2
@right plan.step goal=$goal method=$method.scoped operation=lookup label="Iris Okafor" relation=description limit=2
@pair plan.pair goal=$goal left=$left right=$right
```
