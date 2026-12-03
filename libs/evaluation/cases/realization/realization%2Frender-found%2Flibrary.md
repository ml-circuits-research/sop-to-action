---
id: "realization/render-found/library"
stage: "realization"
family: "render-found"
origin: "eval/stages/cases.mjs#realization/render-found/library"
inputOrder: ["clause","goal","method.lookup","step","request","result","record.one","template.value","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.value cnl.template status=found pattern="{value}"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="Maple Street Public Library" relation=founded evidence=$record.one value="The library opened in 1932."
@record.one kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.one"
@request.render cnl.render input=$result input=$template.value
```

## Result

### Variant 1

```sop
@expected chat.reply text="The library opened in 1932." result=found source=$result template=$template.value
```
