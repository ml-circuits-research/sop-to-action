---
id: "realization/render-unavailable/greenhouse"
stage: "realization"
family: "render-unavailable"
origin: "eval/stages/cases.mjs#realization/render-unavailable/greenhouse"
inputOrder: ["clause","goal","method.lookup","step","request","result","template.unavailable","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.unavailable cnl.template status=unavailable pattern="The knowledge index is unavailable."
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=unavailable step=$step label="East-Side Greenhouse" relation=coordinates
@request.render cnl.render input=$result input=$template.unavailable
```

## Result

### Variant 1

```sop
@expected chat.reply text="The knowledge index is unavailable." result=unavailable source=$result template=$template.unavailable
```
