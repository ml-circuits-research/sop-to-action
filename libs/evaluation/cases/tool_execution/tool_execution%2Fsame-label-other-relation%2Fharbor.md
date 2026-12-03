---
id: "tool_execution/same-label-other-relation/harbor"
stage: "tool_execution"
family: "same-label-other-relation"
origin: "eval/stages/cases.mjs#tool_execution/same-label-other-relation/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.decoy kb.record label="North Harbor" relation=population value="2,000" source=fixture source_id="fixture:record.decoy"
@record.match kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.match"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.lookup plan.method operation=lookup limit=1
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=1
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="North Harbor" relation=description evidence=$record.match value="A sheltered harbor near the lighthouse."
@record.match kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.match"
```
