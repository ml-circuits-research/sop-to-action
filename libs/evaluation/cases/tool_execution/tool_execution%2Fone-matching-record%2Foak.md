---
id: "tool_execution/one-matching-record/oak"
stage: "tool_execution"
family: "one-matching-record"
origin: "eval/stages/cases.mjs#tool_execution/one-matching-record/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.one kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.one"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="Oak" relation=description evidence=$record.one value="An oak can grow for several centuries."
@record.one kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.one"
```
