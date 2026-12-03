---
id: "tool_execution/same-label-other-relation/museum"
stage: "tool_execution"
family: "same-label-other-relation"
origin: "eval/stages/cases.mjs#tool_execution/same-label-other-relation/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.decoy kb.record label="River History Museum" relation=population value="2,000" source=fixture source_id="fixture:record.decoy"
@record.match kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.match"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded
@method.lookup plan.method operation=lookup limit=1
@step plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=1
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="River History Museum" relation=founded evidence=$record.match value="The sign reads \"Local history\" #17."
@record.match kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.match"
```
