---
id: "tool_execution/limit-truncates-identical-values/cafe"
stage: "tool_execution"
family: "limit-truncates-identical-values"
origin: "eval/stages/cases.mjs#tool_execution/limit-truncates-identical-values/cafe"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value"]}}]
---

## Context

```sop
@record.b kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.b"
@record.a kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.lookup plan.method operation=lookup limit=1
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=1
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=ambiguous step=$step label="Café Meridian" relation=description evidence=$record.a
@record.a kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.a"
```
