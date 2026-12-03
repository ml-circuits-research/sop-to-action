---
id: "tool_execution/limit-truncates-identical-values/station"
stage: "tool_execution"
family: "limit-truncates-identical-values"
origin: "eval/stages/cases.mjs#tool_execution/limit-truncates-identical-values/station"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value"]}}]
---

## Context

```sop
@record.b kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.b"
@record.a kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
@method.lookup plan.method operation=lookup limit=1
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=1
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=ambiguous step=$step label="Alder Research Station" relation=coordinates evidence=$record.a
@record.a kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.a"
```
