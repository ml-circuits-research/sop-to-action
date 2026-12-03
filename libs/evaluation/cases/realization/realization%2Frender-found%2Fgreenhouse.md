---
id: "realization/render-found/greenhouse"
stage: "realization"
family: "render-found"
origin: "eval/stages/cases.mjs#realization/render-found/greenhouse"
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
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="East-Side Greenhouse" relation=coordinates evidence=$record.one value="It grows orchids, ferns, and mosses."
@record.one kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.one"
@request.render cnl.render input=$result input=$template.value
```

## Result

### Variant 1

```sop
@expected chat.reply text="It grows orchids, ferns, and mosses." result=found source=$result template=$template.value
```
