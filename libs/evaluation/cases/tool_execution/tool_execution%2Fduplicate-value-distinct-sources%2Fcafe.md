---
id: "tool_execution/duplicate-value-distinct-sources/cafe"
stage: "tool_execution"
family: "duplicate-value-distinct-sources"
origin: "eval/stages/cases.mjs#tool_execution/duplicate-value-distinct-sources/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.b kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=archive source_id="fixture:record.b"
@record.a kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.lookup plan.method operation=lookup limit=2
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=2
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="Café Meridian" relation=description evidence=$record.a evidence=$record.b value="The café serves “house blend” coffee."
@record.a kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.a"
@record.b kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=archive source_id="fixture:record.b"
```
