---
id: "plan_refinement/matching-scope-breaks-fallback-tie/station"
stage: "plan_refinement"
family: "matching-scope-breaks-fallback-tie"
origin: "eval/stages/cases.mjs#plan_refinement/matching-scope-breaks-fallback-tie/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@method.first plan.method operation=lookup limit=4
@method.scoped plan.method operation=lookup limit=2 relation=coordinates
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.scoped operation=lookup label="Alder Research Station" relation=coordinates limit=2
```
