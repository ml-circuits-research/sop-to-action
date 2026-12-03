---
id: "tool_execution/conflicting-values/cafe"
stage: "tool_execution"
family: "conflicting-values"
origin: "eval/stages/cases.mjs#tool_execution/conflicting-values/cafe"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value"]}}]
---

## Context

```sop
@record.b kb.record label="Café Meridian" relation=description value="The survey was inconclusive." source=archive source_id="fixture:record.b"
@record.a kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=ambiguous step=$step label="Café Meridian" relation=description evidence=$record.a evidence=$record.b
@record.a kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Café Meridian" relation=description value="The survey was inconclusive." source=archive source_id="fixture:record.b"
```
