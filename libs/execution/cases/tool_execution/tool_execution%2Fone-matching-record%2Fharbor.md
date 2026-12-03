---
id: "tool_execution/one-matching-record/harbor"
stage: "tool_execution"
family: "one-matching-record"
origin: "eval/stages/cases.mjs#tool_execution/one-matching-record/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.one kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.one"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected tool.result status=found step=$step label="North Harbor" relation=description evidence=$record.one value="A sheltered harbor near the lighthouse."
@record.one kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.one"
```
