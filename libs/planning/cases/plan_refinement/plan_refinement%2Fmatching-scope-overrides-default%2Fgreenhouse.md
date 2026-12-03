---
id: "plan_refinement/matching-scope-overrides-default/greenhouse"
stage: "plan_refinement"
family: "matching-scope-overrides-default"
origin: "eval/stages/cases.mjs#plan_refinement/matching-scope-overrides-default/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.scoped plan.method operation=lookup limit=2 relation=coordinates
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.scoped operation=lookup label="East-Side Greenhouse" relation=coordinates limit=2
```
