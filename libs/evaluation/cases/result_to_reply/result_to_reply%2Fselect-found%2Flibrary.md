---
id: "result_to_reply/select-found/library"
stage: "result_to_reply"
family: "select-found"
origin: "eval/stages/cases.mjs#result_to_reply/select-found/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Maple Street Public Library?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="Maple Street Public Library" relation=founded evidence=$record.one value="The library opened in 1932."
@record.one kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.one"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.value
```
