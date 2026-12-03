---
id: "tool_execution/duplicate-value-distinct-sources/library"
stage: "tool_execution"
family: "duplicate-value-distinct-sources"
origin: "eval/stages/cases.mjs#tool_execution/duplicate-value-distinct-sources/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.b kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=archive source_id="fixture:record.b"
@record.a kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=2
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=2
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="Maple Street Public Library" relation=founded evidence=$record.a evidence=$record.b value="The library opened in 1932."
@record.a kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=archive source_id="fixture:record.b"
```
