---
id: "plan_to_tool/unsupported-step-operation/harbor"
stage: "plan_to_tool"
family: "unsupported-step-operation"
origin: "eval/stages/cases.mjs#plan_to_tool/unsupported-step-operation/harbor"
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
@method.other plan.method operation=summarize limit=8
@step plan.step goal=$goal method=$method.other operation=summarize label="North Harbor" relation=description limit=8
```

## Result

### Variant 1

```sop
# empty
```
