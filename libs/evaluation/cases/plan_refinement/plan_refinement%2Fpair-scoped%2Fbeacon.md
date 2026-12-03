---
id: "plan_refinement/pair-scoped/beacon"
stage: "plan_refinement"
family: "pair-scoped"
origin: "eval/stages/cases.mjs#plan_refinement/pair-scoped/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates right_label="Avery Chen"
@method.scoped plan.method operation=lookup limit=2 relation=coordinates
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.scoped operation=lookup label="Beacon No. 7" relation=coordinates limit=2
@right plan.step goal=$goal method=$method.scoped operation=lookup label="Avery Chen" relation=coordinates limit=2
@pair plan.pair goal=$goal left=$left right=$right
```
