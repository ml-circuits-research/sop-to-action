---
id: "plan_refinement/unmatched-scope-uses-default/library"
stage: "plan_refinement"
family: "unmatched-scope-uses-default"
origin: "eval/stages/cases.mjs#plan_refinement/unmatched-scope-uses-default/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.other plan.method operation=lookup limit=2 relation=population
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
```
