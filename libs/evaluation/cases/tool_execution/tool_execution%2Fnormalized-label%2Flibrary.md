---
id: "tool_execution/normalized-label/library"
stage: "tool_execution"
family: "normalized-label"
origin: "eval/stages/cases.mjs#tool_execution/normalized-label/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.one kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.one"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="  MAPLE  STREET  PUBLIC  LIBRARY  " relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="  MAPLE  STREET  PUBLIC  LIBRARY  " relation=founded limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="  MAPLE  STREET  PUBLIC  LIBRARY  " relation=founded evidence=$record.one value="The library opened in 1932."
@record.one kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.one"
```
