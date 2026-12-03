---
id: "plan_to_tool/unsupported-step-operation/greenhouse"
stage: "plan_to_tool"
family: "unsupported-step-operation"
origin: "eval/stages/cases.mjs#plan_to_tool/unsupported-step-operation/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.other plan.method operation=summarize limit=8
@step plan.step goal=$goal method=$method.other operation=summarize label="East-Side Greenhouse" relation=coordinates limit=8
```

## Result

### Variant 1

```sop
# empty
```
