---
id: "plan_refinement/renamed-goal-and-unrelated-source/oak"
stage: "plan_refinement"
family: "renamed-goal-and-unrelated-source"
origin: "eval/stages/cases.mjs#plan_refinement/renamed-goal-and-unrelated-source/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@requested.goal plan.goal source=$main label="Oak" relation=description
@unrelated syntax.clause form=fragment
@main syntax.clause form=interrogative verb="is"
```

## Result

### Variant 1

```sop
@expected plan.step goal=$requested.goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
```
