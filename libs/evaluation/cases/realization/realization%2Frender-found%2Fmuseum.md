---
id: "realization/render-found/museum"
stage: "realization"
family: "render-found"
origin: "eval/stages/cases.mjs#realization/render-found/museum"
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
@goal plan.goal source=$clause label="River History Museum" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="River History Museum" relation=founded evidence=$record.one value="The sign reads \"Local history\" #17."
@record.one kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.one"
@request.render cnl.render input=$result input=$template.value
```

## Result

### Variant 1

```sop
@expected chat.reply text="The sign reads \"Local history\" #17." result=found source=$result template=$template.value
```
