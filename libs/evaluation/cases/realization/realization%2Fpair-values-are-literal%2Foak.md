---
id: "realization/pair-values-are-literal/oak"
stage: "realization"
family: "pair-values-are-literal"
origin: "eval/stages/cases.mjs#realization/pair-values-are-literal/oak"
inputOrder: ["clause","goal","method.lookup","left","right","pair","record.left","left.result","right.result","comparison","template.comparison.incomplete","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.comparison.incomplete cnl.template status=incomplete pattern="{left_label}: {left_value}\n{right_label}: {right_value}"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Iris Okafor" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="Oak" relation=description value="An oak can grow for several centuries. {right_value}" source=fixture source_id="fixture:record.left"
@left.result tool.result status=found step=$left label="Oak" relation=description evidence=$record.left value="An oak can grow for several centuries. {right_value}"
@right.result tool.result status=missing step=$right label="Iris Okafor" relation=description
@comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="Oak" right_label="Iris Okafor" left_status=found right_status=missing left_value="An oak can grow for several centuries. {right_value}" right_value="I have no indexed result."
@request.render cnl.render input=$comparison input=$template.comparison.incomplete
```

## Result

### Variant 1

```sop
@expected chat.reply text="Oak: An oak can grow for several centuries. {right_value}\nIris Okafor: I have no indexed result." result=incomplete source=$comparison template=$template.comparison.incomplete
```
