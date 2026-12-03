---
id: "result_to_reply/select-found/oak"
stage: "result_to_reply"
family: "select-found"
origin: "eval/stages/cases.mjs#result_to_reply/select-found/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Oak?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="Oak" relation=description evidence=$record.one value="An oak can grow for several centuries."
@record.one kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.one"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.value
```
