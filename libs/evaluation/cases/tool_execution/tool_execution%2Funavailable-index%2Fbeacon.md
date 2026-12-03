---
id: "tool_execution/unavailable-index/beacon"
stage: "tool_execution"
family: "unavailable-index"
origin: "eval/stages/cases.mjs#tool_execution/unavailable-index/beacon"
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
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=unavailable step=$step label="Beacon No. 7" relation=coordinates
```
