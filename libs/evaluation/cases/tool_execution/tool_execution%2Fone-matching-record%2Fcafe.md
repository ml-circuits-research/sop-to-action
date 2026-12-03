---
id: "tool_execution/one-matching-record/cafe"
stage: "tool_execution"
family: "one-matching-record"
origin: "eval/stages/cases.mjs#tool_execution/one-matching-record/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.one kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.one"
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
@expected tool.result status=found step=$step label="Café Meridian" relation=description evidence=$record.one value="The café serves “house blend” coffee."
@record.one kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.one"
```
