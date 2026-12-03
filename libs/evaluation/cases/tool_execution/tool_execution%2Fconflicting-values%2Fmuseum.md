---
id: "tool_execution/conflicting-values/museum"
stage: "tool_execution"
family: "conflicting-values"
origin: "eval/stages/cases.mjs#tool_execution/conflicting-values/museum"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value"]}}]
---

## Context

```sop
@record.b kb.record label="River History Museum" relation=founded value="The survey was inconclusive." source=archive source_id="fixture:record.b"
@record.a kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.a"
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
@expected tool.result status=ambiguous step=$step label="River History Museum" relation=founded evidence=$record.a evidence=$record.b
@record.a kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.a"
@record.b kb.record label="River History Museum" relation=founded value="The survey was inconclusive." source=archive source_id="fixture:record.b"
```
