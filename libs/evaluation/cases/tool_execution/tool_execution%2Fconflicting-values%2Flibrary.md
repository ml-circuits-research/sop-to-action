---
id: "tool_execution/conflicting-values/library"
stage: "tool_execution"
family: "conflicting-values"
origin: "eval/stages/cases.mjs#tool_execution/conflicting-values/library"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value"]}}]
---

## Context

```sop
@record.b kb.record label="Maple Street Public Library" relation=founded value="The survey was inconclusive." source=archive source_id="fixture:record.b"
@record.a kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=ambiguous step=$step label="Maple Street Public Library" relation=founded evidence=$record.a evidence=$record.b
@record.a kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Maple Street Public Library" relation=founded value="The survey was inconclusive." source=archive source_id="fixture:record.b"
```
