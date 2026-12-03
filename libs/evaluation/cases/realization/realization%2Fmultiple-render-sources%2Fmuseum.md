---
id: "realization/multiple-render-sources/museum"
stage: "realization"
family: "multiple-render-sources"
origin: "eval/stages/cases.mjs#realization/multiple-render-sources/museum"
inputOrder: ["clause","goal","method.lookup","step","request","result","turn","template.custom","template.other","request.first","request.second"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.custom cnl.template status=missing pattern="Missing {label}."
@template.other cnl.template status=unsupported pattern="Unsupported: {text}"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=missing step=$step label="River History Museum" relation=founded
@turn turn.input text="What is River History Museum?"
@request.first cnl.render input=$result input=$template.custom
@request.second cnl.render input=$turn input=$template.other
```

## Result

### Variant 1

```sop
@first chat.reply text="Missing River History Museum." result=missing source=$result template=$template.custom
@second chat.reply text="Unsupported: What is River History Museum?" result=unsupported source=$turn template=$template.other
```
