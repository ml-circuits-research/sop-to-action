---
id: "tool_execution/related-name-is-not-a-match/greenhouse"
stage: "tool_execution"
family: "related-name-is-not-a-match"
origin: "eval/stages/cases.mjs#tool_execution/related-name-is-not-a-match/greenhouse"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value","evidence"]}}]
---

## Context

```sop
@record.near kb.record label="Old East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.near"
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
@expected tool.result status=missing step=$step label="East-Side Greenhouse" relation=coordinates
```
