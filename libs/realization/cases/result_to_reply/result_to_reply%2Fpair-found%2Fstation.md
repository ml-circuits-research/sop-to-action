---
id: "result_to_reply/pair-found/station"
stage: "result_to_reply"
family: "pair-found"
origin: "eval/stages/cases.mjs#result_to_reply/pair-found/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Alder Research Station?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates right_label="Jonah Finch"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Jonah Finch" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.left"
@record.right kb.record label="Jonah Finch" relation=coordinates value="Indexed for Jonah Finch." source=fixture source_id="fixture:record.right"
@right.result tool.result status=found step=$right label="Jonah Finch" relation=coordinates evidence=$record.right value="Indexed for Jonah Finch."
@left.result tool.result status=found step=$left label="Alder Research Station" relation=coordinates evidence=$record.left value="A research station on an island."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=found pair=$pair left_result=$left.result right_result=$right.result left_label="Alder Research Station" right_label="Jonah Finch" left_status=found right_status=found left_value="A research station on an island." right_value="Indexed for Jonah Finch."
@expected.render cnl.render input=$expected.comparison input=$template.comparison.found
```
