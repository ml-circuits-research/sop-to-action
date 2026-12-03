---
id: "tool_execution/same-label-other-relation/greenhouse"
stage: "tool_execution"
family: "same-label-other-relation"
origin: "eval/stages/cases.mjs#tool_execution/same-label-other-relation/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.decoy kb.record label="East-Side Greenhouse" relation=population value="2,000" source=fixture source_id="fixture:record.decoy"
@record.match kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.match"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=1
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=1
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="East-Side Greenhouse" relation=coordinates evidence=$record.match value="It grows orchids, ferns, and mosses."
@record.match kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.match"
```
