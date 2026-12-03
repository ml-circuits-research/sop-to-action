---
id: "tool_execution/same-label-other-relation/cafe"
stage: "tool_execution"
family: "same-label-other-relation"
origin: "eval/stages/cases.mjs#tool_execution/same-label-other-relation/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.decoy kb.record label="Café Meridian" relation=population value="2,000" source=fixture source_id="fixture:record.decoy"
@record.match kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.match"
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
@expected tool.result status=found step=$step label="Café Meridian" relation=description evidence=$record.match value="The café serves “house blend” coffee."
@record.match kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.match"
```
