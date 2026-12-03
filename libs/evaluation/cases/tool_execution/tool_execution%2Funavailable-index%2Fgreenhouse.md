---
id: "tool_execution/unavailable-index/greenhouse"
stage: "tool_execution"
family: "unavailable-index"
origin: "eval/stages/cases.mjs#tool_execution/unavailable-index/greenhouse"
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
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=unavailable step=$step label="East-Side Greenhouse" relation=coordinates
```
