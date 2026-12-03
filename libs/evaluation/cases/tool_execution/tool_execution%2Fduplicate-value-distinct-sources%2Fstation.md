---
id: "tool_execution/duplicate-value-distinct-sources/station"
stage: "tool_execution"
family: "duplicate-value-distinct-sources"
origin: "eval/stages/cases.mjs#tool_execution/duplicate-value-distinct-sources/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.b kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=archive source_id="fixture:record.b"
@record.a kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
@method.lookup plan.method operation=lookup limit=2
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=2
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="Alder Research Station" relation=coordinates evidence=$record.a evidence=$record.b value="A research station on an island."
@record.a kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=archive source_id="fixture:record.b"
```
