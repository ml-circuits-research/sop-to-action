---
id: "plan_refinement/renamed-goal-and-unrelated-source/greenhouse"
stage: "plan_refinement"
family: "renamed-goal-and-unrelated-source"
origin: "eval/stages/cases.mjs#plan_refinement/renamed-goal-and-unrelated-source/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@requested.goal plan.goal source=$main label="East-Side Greenhouse" relation=coordinates
@unrelated syntax.clause form=fragment
@main syntax.clause form=interrogative verb="is"
```

## Result

### Variant 1

```sop
@expected plan.step goal=$requested.goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
```
