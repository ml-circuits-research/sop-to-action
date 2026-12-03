---
id: "plan_to_tool/lookup-step/beacon"
stage: "plan_to_tool"
family: "lookup-step"
origin: "eval/stages/cases.mjs#plan_to_tool/lookup-step/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
```

## Result

### Variant 1

```sop
@expected tool.lookup input=$step
```
