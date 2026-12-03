---
id: "tool_execution/normalized-label/beacon"
stage: "tool_execution"
family: "normalized-label"
origin: "eval/stages/cases.mjs#tool_execution/normalized-label/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.one kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.one"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="  BEACON  NO.  7  " relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="  BEACON  NO.  7  " relation=coordinates limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="  BEACON  NO.  7  " relation=coordinates evidence=$record.one value="The beacon marks the eastern channel."
@record.one kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.one"
```
