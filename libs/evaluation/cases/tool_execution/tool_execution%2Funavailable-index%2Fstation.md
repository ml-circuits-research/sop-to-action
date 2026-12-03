---
id: "tool_execution/unavailable-index/station"
stage: "tool_execution"
family: "unavailable-index"
origin: "eval/stages/cases.mjs#tool_execution/unavailable-index/station"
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
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=unavailable step=$step label="Alder Research Station" relation=coordinates
```
