---
id: "result_to_reply/pair-ambiguous/oak"
stage: "result_to_reply"
family: "pair-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/pair-ambiguous/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Oak?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Iris Okafor" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.left"
@record.right kb.record label="Iris Okafor" relation=description value="Indexed for Iris Okafor." source=fixture source_id="fixture:record.right"
@record.conflict kb.record label="Iris Okafor" relation=description value="Conflicting entry." source=archive source_id="fixture:record.conflict"
@right.result tool.result status=ambiguous step=$right label="Iris Okafor" relation=description evidence=$record.conflict evidence=$record.right
@left.result tool.result status=found step=$left label="Oak" relation=description evidence=$record.left value="An oak can grow for several centuries."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="Oak" right_label="Iris Okafor" left_status=found right_status=ambiguous left_value="An oak can grow for several centuries." right_value="Several indexed matches were found. Which one did you mean?"
@expected.render cnl.render input=$expected.comparison input=$template.comparison.incomplete
```
