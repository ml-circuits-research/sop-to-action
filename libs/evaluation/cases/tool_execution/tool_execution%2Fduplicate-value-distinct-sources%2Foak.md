---
id: "tool_execution/duplicate-value-distinct-sources/oak"
stage: "tool_execution"
family: "duplicate-value-distinct-sources"
origin: "eval/stages/cases.mjs#tool_execution/duplicate-value-distinct-sources/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.b kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=archive source_id="fixture:record.b"
@record.a kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description
@method.lookup plan.method operation=lookup limit=2
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=2
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="Oak" relation=description evidence=$record.a evidence=$record.b value="An oak can grow for several centuries."
@record.a kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=archive source_id="fixture:record.b"
```
