---
id: "result_to_reply/explicit-additional-status-template/harbor"
stage: "result_to_reply"
family: "explicit-additional-status-template"
origin: "eval/stages/cases.mjs#result_to_reply/explicit-additional-status-template/harbor"
inputOrder: ["turn","clause","goal","method.lookup","step","request","result","template.pending"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.pending cnl.template status=pending pattern="The index is preparing a response."
```

## Request

```sop
@turn turn.input text="What is North Harbor?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=pending step=$step label="North Harbor" relation=description
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.pending
```
