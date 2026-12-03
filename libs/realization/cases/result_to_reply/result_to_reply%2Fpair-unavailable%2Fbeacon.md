---
id: "result_to_reply/pair-unavailable/beacon"
stage: "result_to_reply"
family: "pair-unavailable"
origin: "eval/stages/cases.mjs#result_to_reply/pair-unavailable/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Beacon No. 7?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates right_label="Avery Chen"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Avery Chen" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.left"
@right.result tool.result status=unavailable step=$right label="Avery Chen" relation=coordinates
@left.result tool.result status=found step=$left label="Beacon No. 7" relation=coordinates evidence=$record.left value="The beacon marks the eastern channel."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="Beacon No. 7" right_label="Avery Chen" left_status=found right_status=unavailable left_value="The beacon marks the eastern channel." right_value="I could not access the sources for this result."
@expected.render cnl.render input=$expected.comparison input=$template.comparison.incomplete
```
