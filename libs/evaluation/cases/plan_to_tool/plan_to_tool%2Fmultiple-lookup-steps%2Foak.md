---
id: "plan_to_tool/multiple-lookup-steps/oak"
stage: "plan_to_tool"
family: "multiple-lookup-steps"
origin: "eval/stages/cases.mjs#plan_to_tool/multiple-lookup-steps/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description
@method.lookup plan.method operation=lookup limit=8
@second.goal plan.goal source=$clause label="Iris Okafor" relation=description
@second.step plan.step goal=$second.goal method=$method.lookup operation=lookup label="Iris Okafor" relation=description limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
```

## Result

### Variant 1

```sop
@first tool.lookup input=$step
@second tool.lookup input=$second.step
```
