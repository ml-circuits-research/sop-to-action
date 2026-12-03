---
id: "realization/multiple-render-sources/library"
stage: "realization"
family: "multiple-render-sources"
origin: "eval/stages/cases.mjs#realization/multiple-render-sources/library"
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
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=missing step=$step label="Maple Street Public Library" relation=founded
@turn turn.input text="What is Maple Street Public Library?"
@request.first cnl.render input=$result input=$template.custom
@request.second cnl.render input=$turn input=$template.other
```

## Result

### Variant 1

```sop
@first chat.reply text="Missing Maple Street Public Library." result=missing source=$result template=$template.custom
@second chat.reply text="Unsupported: What is Maple Street Public Library?" result=unsupported source=$turn template=$template.other
```
