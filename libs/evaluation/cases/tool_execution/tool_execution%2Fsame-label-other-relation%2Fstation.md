---
id: "tool_execution/same-label-other-relation/station"
stage: "tool_execution"
family: "same-label-other-relation"
origin: "eval/stages/cases.mjs#tool_execution/same-label-other-relation/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.decoy kb.record label="Alder Research Station" relation=population value="2,000" source=fixture source_id="fixture:record.decoy"
@record.match kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.match"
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
@expected tool.result status=found step=$step label="Alder Research Station" relation=coordinates evidence=$record.match value="A research station on an island."
@record.match kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.match"
```
