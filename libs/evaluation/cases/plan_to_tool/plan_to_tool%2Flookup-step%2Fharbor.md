---
id: "plan_to_tool/lookup-step/harbor"
stage: "plan_to_tool"
family: "lookup-step"
origin: "eval/stages/cases.mjs#plan_to_tool/lookup-step/harbor"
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
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
```

## Result

### Variant 1

```sop
@expected tool.lookup input=$step
```
