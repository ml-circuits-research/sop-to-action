---
id: "plan_refinement/unsupported-method-operation-uses-default/harbor"
stage: "plan_refinement"
family: "unsupported-method-operation-uses-default"
origin: "eval/stages/cases.mjs#plan_refinement/unsupported-method-operation-uses-default/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.other plan.method operation=summarize limit=2 relation=description
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
```
