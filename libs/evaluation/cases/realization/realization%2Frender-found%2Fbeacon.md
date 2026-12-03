---
id: "realization/render-found/beacon"
stage: "realization"
family: "render-found"
origin: "eval/stages/cases.mjs#realization/render-found/beacon"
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
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="Beacon No. 7" relation=coordinates evidence=$record.one value="The beacon marks the eastern channel."
@record.one kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.one"
@request.render cnl.render input=$result input=$template.value
```

## Result

### Variant 1

```sop
@expected chat.reply text="The beacon marks the eastern channel." result=found source=$result template=$template.value
```
