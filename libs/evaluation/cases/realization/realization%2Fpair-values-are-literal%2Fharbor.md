---
id: "realization/pair-values-are-literal/harbor"
stage: "realization"
family: "pair-values-are-literal"
origin: "eval/stages/cases.mjs#realization/pair-values-are-literal/harbor"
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
@goal plan.goal source=$clause label="North Harbor" relation=description right_label="Amelia Reed"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Amelia Reed" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse. {right_value}" source=fixture source_id="fixture:record.left"
@left.result tool.result status=found step=$left label="North Harbor" relation=description evidence=$record.left value="A sheltered harbor near the lighthouse. {right_value}"
@right.result tool.result status=missing step=$right label="Amelia Reed" relation=description
@comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="North Harbor" right_label="Amelia Reed" left_status=found right_status=missing left_value="A sheltered harbor near the lighthouse. {right_value}" right_value="I have no indexed result."
@request.render cnl.render input=$comparison input=$template.comparison.incomplete
```

## Result

### Variant 1

```sop
@expected chat.reply text="North Harbor: A sheltered harbor near the lighthouse. {right_value}\nAmelia Reed: I have no indexed result." result=incomplete source=$comparison template=$template.comparison.incomplete
```
