---
id: "realization/pair-values-are-literal/beacon"
stage: "realization"
family: "pair-values-are-literal"
origin: "eval/stages/cases.mjs#realization/pair-values-are-literal/beacon"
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
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates right_label="Avery Chen"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Avery Chen" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel. {right_value}" source=fixture source_id="fixture:record.left"
@left.result tool.result status=found step=$left label="Beacon No. 7" relation=coordinates evidence=$record.left value="The beacon marks the eastern channel. {right_value}"
@right.result tool.result status=missing step=$right label="Avery Chen" relation=coordinates
@comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="Beacon No. 7" right_label="Avery Chen" left_status=found right_status=missing left_value="The beacon marks the eastern channel. {right_value}" right_value="I have no indexed result."
@request.render cnl.render input=$comparison input=$template.comparison.incomplete
```

## Result

### Variant 1

```sop
@expected chat.reply text="Beacon No. 7: The beacon marks the eastern channel. {right_value}\nAvery Chen: I have no indexed result." result=incomplete source=$comparison template=$template.comparison.incomplete
```
