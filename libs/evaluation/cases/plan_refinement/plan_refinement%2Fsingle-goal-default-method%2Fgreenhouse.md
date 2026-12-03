---
id: "plan_refinement/single-goal-default-method/greenhouse"
stage: "plan_refinement"
family: "single-goal-default-method"
origin: "eval/stages/cases.mjs#plan_refinement/single-goal-default-method/greenhouse"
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
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
```
