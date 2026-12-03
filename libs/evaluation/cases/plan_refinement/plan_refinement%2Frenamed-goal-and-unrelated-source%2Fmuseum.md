---
id: "plan_refinement/renamed-goal-and-unrelated-source/museum"
stage: "plan_refinement"
family: "renamed-goal-and-unrelated-source"
origin: "eval/stages/cases.mjs#plan_refinement/renamed-goal-and-unrelated-source/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@requested.goal plan.goal source=$main label="River History Museum" relation=founded
@unrelated syntax.clause form=fragment
@main syntax.clause form=interrogative verb="is"
```

## Result

### Variant 1

```sop
@expected plan.step goal=$requested.goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
```
