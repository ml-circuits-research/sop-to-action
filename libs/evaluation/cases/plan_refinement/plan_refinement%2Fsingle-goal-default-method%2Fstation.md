---
id: "plan_refinement/single-goal-default-method/station"
stage: "plan_refinement"
family: "single-goal-default-method"
origin: "eval/stages/cases.mjs#plan_refinement/single-goal-default-method/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
```
