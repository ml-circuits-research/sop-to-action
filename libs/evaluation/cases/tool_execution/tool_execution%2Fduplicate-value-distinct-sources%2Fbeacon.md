---
id: "tool_execution/duplicate-value-distinct-sources/beacon"
stage: "tool_execution"
family: "duplicate-value-distinct-sources"
origin: "eval/stages/cases.mjs#tool_execution/duplicate-value-distinct-sources/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.b kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=archive source_id="fixture:record.b"
@record.a kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.lookup plan.method operation=lookup limit=2
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=2
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="Beacon No. 7" relation=coordinates evidence=$record.a evidence=$record.b value="The beacon marks the eastern channel."
@record.a kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=archive source_id="fixture:record.b"
```
