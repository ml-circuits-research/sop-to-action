---
id: "realization/pair-values-are-literal/museum"
stage: "realization"
family: "pair-values-are-literal"
origin: "eval/stages/cases.mjs#realization/pair-values-are-literal/museum"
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
@goal plan.goal source=$clause label="River History Museum" relation=founded right_label="Theo Price"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Theo Price" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17. {right_value}" source=fixture source_id="fixture:record.left"
@left.result tool.result status=found step=$left label="River History Museum" relation=founded evidence=$record.left value="The sign reads \"Local history\" #17. {right_value}"
@right.result tool.result status=missing step=$right label="Theo Price" relation=founded
@comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="River History Museum" right_label="Theo Price" left_status=found right_status=missing left_value="The sign reads \"Local history\" #17. {right_value}" right_value="I have no indexed result."
@request.render cnl.render input=$comparison input=$template.comparison.incomplete
```

## Result

### Variant 1

```sop
@expected chat.reply text="River History Museum: The sign reads \"Local history\" #17. {right_value}\nTheo Price: I have no indexed result." result=incomplete source=$comparison template=$template.comparison.incomplete
```
