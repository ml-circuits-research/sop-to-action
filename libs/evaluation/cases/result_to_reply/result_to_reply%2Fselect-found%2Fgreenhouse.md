---
id: "result_to_reply/select-found/greenhouse"
stage: "result_to_reply"
family: "select-found"
origin: "eval/stages/cases.mjs#result_to_reply/select-found/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is East-Side Greenhouse?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="East-Side Greenhouse" relation=coordinates evidence=$record.one value="It grows orchids, ferns, and mosses."
@record.one kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.one"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.value
```
