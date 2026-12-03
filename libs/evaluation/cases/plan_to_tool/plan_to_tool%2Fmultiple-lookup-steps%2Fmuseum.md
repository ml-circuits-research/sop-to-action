---
id: "plan_to_tool/multiple-lookup-steps/museum"
stage: "plan_to_tool"
family: "multiple-lookup-steps"
origin: "eval/stages/cases.mjs#plan_to_tool/multiple-lookup-steps/museum"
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
@method.lookup plan.method operation=lookup limit=8
@second.goal plan.goal source=$clause label="Theo Price" relation=description
@second.step plan.step goal=$second.goal method=$method.lookup operation=lookup label="Theo Price" relation=description limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
```

## Result

### Variant 1

```sop
@first tool.lookup input=$step
@second tool.lookup input=$second.step
```
