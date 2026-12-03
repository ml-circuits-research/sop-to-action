---
id: "tool_execution/conflicting-values/station"
stage: "tool_execution"
family: "conflicting-values"
origin: "eval/stages/cases.mjs#tool_execution/conflicting-values/station"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value"]}}]
---

## Context

```sop
@record.b kb.record label="Alder Research Station" relation=coordinates value="The survey was inconclusive." source=archive source_id="fixture:record.b"
@record.a kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.a"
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
@expected tool.result status=ambiguous step=$step label="Alder Research Station" relation=coordinates evidence=$record.a evidence=$record.b
@record.a kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Alder Research Station" relation=coordinates value="The survey was inconclusive." source=archive source_id="fixture:record.b"
```
