---
id: "result_to_reply/pair-unavailable/museum"
stage: "result_to_reply"
family: "pair-unavailable"
origin: "eval/stages/cases.mjs#result_to_reply/pair-unavailable/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is River History Museum?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded right_label="Theo Price"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Theo Price" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.left"
@right.result tool.result status=unavailable step=$right label="Theo Price" relation=founded
@left.result tool.result status=found step=$left label="River History Museum" relation=founded evidence=$record.left value="The sign reads \"Local history\" #17."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="River History Museum" right_label="Theo Price" left_status=found right_status=unavailable left_value="The sign reads \"Local history\" #17." right_value="I could not access the sources for this result."
@expected.render cnl.render input=$expected.comparison input=$template.comparison.incomplete
```
