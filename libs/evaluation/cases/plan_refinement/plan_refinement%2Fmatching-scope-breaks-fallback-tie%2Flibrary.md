---
id: "plan_refinement/matching-scope-breaks-fallback-tie/library"
stage: "plan_refinement"
family: "matching-scope-breaks-fallback-tie"
origin: "eval/stages/cases.mjs#plan_refinement/matching-scope-breaks-fallback-tie/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@method.first plan.method operation=lookup limit=4
@method.scoped plan.method operation=lookup limit=2 relation=founded
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.scoped operation=lookup label="Maple Street Public Library" relation=founded limit=2
```
