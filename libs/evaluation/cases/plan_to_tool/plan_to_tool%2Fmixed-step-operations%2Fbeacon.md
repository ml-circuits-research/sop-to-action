---
id: "plan_to_tool/mixed-step-operations/beacon"
stage: "plan_to_tool"
family: "mixed-step-operations"
origin: "eval/stages/cases.mjs#plan_to_tool/mixed-step-operations/beacon"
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
@second.goal plan.goal source=$clause label="Avery Chen" relation=description
@method.other plan.method operation=summarize limit=8
@other plan.step goal=$second.goal method=$method.other operation=summarize label="Avery Chen" relation=description limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
```

## Result

### Variant 1

```sop
@expected tool.lookup input=$step
```
