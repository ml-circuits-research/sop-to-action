---
id: "plan_refinement/pair-fallback/beacon"
stage: "plan_refinement"
family: "pair-fallback"
origin: "eval/stages/cases.mjs#plan_refinement/pair-fallback/beacon"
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
@method.scoped plan.method operation=lookup limit=2 relation=population
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Avery Chen" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
```
