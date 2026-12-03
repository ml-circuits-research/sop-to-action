---
id: "realization/render-missing/library"
stage: "realization"
family: "render-missing"
origin: "eval/stages/cases.mjs#realization/render-missing/library"
inputOrder: ["clause","goal","method.lookup","step","request","result","template.missing","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.missing cnl.template status=missing pattern="I have no indexed {relation} for {label}."
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=missing step=$step label="Maple Street Public Library" relation=founded
@request.render cnl.render input=$result input=$template.missing
```

## Result

### Variant 1

```sop
@expected chat.reply text="I have no indexed founded for Maple Street Public Library." result=missing source=$result template=$template.missing
```
