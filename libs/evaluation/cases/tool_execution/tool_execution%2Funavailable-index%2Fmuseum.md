---
id: "tool_execution/unavailable-index/museum"
stage: "tool_execution"
family: "unavailable-index"
origin: "eval/stages/cases.mjs#tool_execution/unavailable-index/museum"
storage: "unavailable"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value","evidence"]}}]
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
@step plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=unavailable step=$step label="River History Museum" relation=founded
```
