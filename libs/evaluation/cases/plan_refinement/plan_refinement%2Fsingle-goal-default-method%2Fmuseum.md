---
id: "plan_refinement/single-goal-default-method/museum"
stage: "plan_refinement"
family: "single-goal-default-method"
origin: "eval/stages/cases.mjs#plan_refinement/single-goal-default-method/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
```
