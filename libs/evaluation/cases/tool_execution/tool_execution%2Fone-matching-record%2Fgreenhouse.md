---
id: "tool_execution/one-matching-record/greenhouse"
stage: "tool_execution"
family: "one-matching-record"
origin: "eval/stages/cases.mjs#tool_execution/one-matching-record/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.one kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.one"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="East-Side Greenhouse" relation=coordinates evidence=$record.one value="It grows orchids, ferns, and mosses."
@record.one kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.one"
```
