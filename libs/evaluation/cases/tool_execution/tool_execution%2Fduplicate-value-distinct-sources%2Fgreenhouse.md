---
id: "tool_execution/duplicate-value-distinct-sources/greenhouse"
stage: "tool_execution"
family: "duplicate-value-distinct-sources"
origin: "eval/stages/cases.mjs#tool_execution/duplicate-value-distinct-sources/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.b kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=archive source_id="fixture:record.b"
@record.a kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=2
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=2
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="East-Side Greenhouse" relation=coordinates evidence=$record.a evidence=$record.b value="It grows orchids, ferns, and mosses."
@record.a kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.a"
@record.b kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=archive source_id="fixture:record.b"
```
