---
id: "tool_execution/same-label-missing-relation/greenhouse"
stage: "tool_execution"
family: "same-label-missing-relation"
origin: "eval/stages/cases.mjs#tool_execution/same-label-missing-relation/greenhouse"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value","evidence"]}}]
---

## Context

```sop
@record.other kb.record label="East-Side Greenhouse" relation=population value="2,000" source=fixture source_id="fixture:record.other"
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
@expected tool.result status=missing step=$step label="East-Side Greenhouse" relation=coordinates
```
