---
id: "result_to_reply/pair-found/harbor"
stage: "result_to_reply"
family: "pair-found"
origin: "eval/stages/cases.mjs#result_to_reply/pair-found/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is North Harbor?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description right_label="Amelia Reed"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Amelia Reed" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.left"
@record.right kb.record label="Amelia Reed" relation=description value="Indexed for Amelia Reed." source=fixture source_id="fixture:record.right"
@right.result tool.result status=found step=$right label="Amelia Reed" relation=description evidence=$record.right value="Indexed for Amelia Reed."
@left.result tool.result status=found step=$left label="North Harbor" relation=description evidence=$record.left value="A sheltered harbor near the lighthouse."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=found pair=$pair left_result=$left.result right_result=$right.result left_label="North Harbor" right_label="Amelia Reed" left_status=found right_status=found left_value="A sheltered harbor near the lighthouse." right_value="Indexed for Amelia Reed."
@expected.render cnl.render input=$expected.comparison input=$template.comparison.found
```
