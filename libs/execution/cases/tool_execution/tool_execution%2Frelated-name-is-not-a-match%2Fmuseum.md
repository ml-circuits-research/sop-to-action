---
id: "tool_execution/related-name-is-not-a-match/museum"
stage: "tool_execution"
family: "related-name-is-not-a-match"
origin: "eval/stages/cases.mjs#tool_execution/related-name-is-not-a-match/museum"
variants: [{"name":"Expected output","mode":"pattern","absent":{"expected":["value","evidence"]}}]
---

## Context

```sop
@record.near kb.record label="Old River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.near"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=missing step=$step label="River History Museum" relation=founded
```
