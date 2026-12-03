---
id: "tool_execution/related-name-is-not-a-match/cafe"
stage: "tool_execution"
family: "related-name-is-not-a-match"
origin: "eval/stages/cases.mjs#tool_execution/related-name-is-not-a-match/cafe"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value","evidence"]}}]
---

## Context

```sop
@record.near kb.record label="Old Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.near"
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
@expected tool.result status=missing step=$step label="Café Meridian" relation=description
```
