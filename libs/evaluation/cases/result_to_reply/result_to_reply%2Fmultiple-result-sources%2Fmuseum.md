---
id: "result_to_reply/multiple-result-sources/museum"
stage: "result_to_reply"
family: "multiple-result-sources"
origin: "eval/stages/cases.mjs#result_to_reply/multiple-result-sources/museum"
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
@second.result tool.result status=unavailable step=$step label="River History Museum" relation=founded
@first.result tool.result status=missing step=$step label="River History Museum" relation=founded
```

## Result

### Variant 1

```sop
@first cnl.render input=$first.result input=$template.missing
@second cnl.render input=$second.result input=$template.unavailable
```
