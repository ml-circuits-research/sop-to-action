---
id: "realization/render-found/cafe"
stage: "realization"
family: "render-found"
origin: "eval/stages/cases.mjs#realization/render-found/cafe"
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
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="Café Meridian" relation=description evidence=$record.one value="The café serves “house blend” coffee."
@record.one kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.one"
@request.render cnl.render input=$result input=$template.value
```

## Result

### Variant 1

```sop
@expected chat.reply text="The café serves “house blend” coffee." result=found source=$result template=$template.value
```
