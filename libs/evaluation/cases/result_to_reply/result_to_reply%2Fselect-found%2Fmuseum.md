---
id: "result_to_reply/select-found/museum"
stage: "result_to_reply"
family: "select-found"
origin: "eval/stages/cases.mjs#result_to_reply/select-found/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is River History Museum?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="River History Museum" relation=founded evidence=$record.one value="The sign reads \"Local history\" #17."
@record.one kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.one"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.value
```
