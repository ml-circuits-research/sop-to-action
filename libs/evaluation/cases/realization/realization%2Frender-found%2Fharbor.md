---
id: "realization/render-found/harbor"
stage: "realization"
family: "render-found"
origin: "eval/stages/cases.mjs#realization/render-found/harbor"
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
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="North Harbor" relation=description evidence=$record.one value="A sheltered harbor near the lighthouse."
@record.one kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.one"
@request.render cnl.render input=$result input=$template.value
```

## Result

### Variant 1

```sop
@expected chat.reply text="A sheltered harbor near the lighthouse." result=found source=$result template=$template.value
```
