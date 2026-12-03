---
id: "plan_refinement/unsupported-method-operation-uses-default/museum"
stage: "plan_refinement"
family: "unsupported-method-operation-uses-default"
origin: "eval/stages/cases.mjs#plan_refinement/unsupported-method-operation-uses-default/museum"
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
@method.other plan.method operation=summarize limit=2 relation=founded
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
```
