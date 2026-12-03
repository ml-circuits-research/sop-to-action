---
id: "tool_execution/normalized-label/station"
stage: "tool_execution"
family: "normalized-label"
origin: "eval/stages/cases.mjs#tool_execution/normalized-label/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.one kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.one"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="  ALDER  RESEARCH  STATION  " relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="  ALDER  RESEARCH  STATION  " relation=coordinates limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="  ALDER  RESEARCH  STATION  " relation=coordinates evidence=$record.one value="A research station on an island."
@record.one kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.one"
```
