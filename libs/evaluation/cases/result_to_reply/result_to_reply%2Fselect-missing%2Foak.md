---
id: "result_to_reply/select-missing/oak"
stage: "result_to_reply"
family: "select-missing"
origin: "eval/stages/cases.mjs#result_to_reply/select-missing/oak"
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
@result tool.result status=missing step=$step label="Oak" relation=description
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.missing
```
