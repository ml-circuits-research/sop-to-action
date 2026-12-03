---
id: "plan_to_tool/mixed-step-operations/cafe"
stage: "plan_to_tool"
family: "mixed-step-operations"
origin: "eval/stages/cases.mjs#plan_to_tool/mixed-step-operations/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.lookup plan.method operation=lookup limit=8
@second.goal plan.goal source=$clause label="Ada Rivera" relation=description
@method.other plan.method operation=summarize limit=8
@other plan.step goal=$second.goal method=$method.other operation=summarize label="Ada Rivera" relation=description limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
```

## Result

### Variant 1

```sop
@expected tool.lookup input=$step
```
