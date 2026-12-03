---
id: "result_to_reply/pair-ambiguous/station"
stage: "result_to_reply"
family: "pair-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/pair-ambiguous/station"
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
@record.conflict kb.record label="Jonah Finch" relation=coordinates value="Conflicting entry." source=archive source_id="fixture:record.conflict"
@right.result tool.result status=ambiguous step=$right label="Jonah Finch" relation=coordinates evidence=$record.conflict evidence=$record.right
@left.result tool.result status=found step=$left label="Alder Research Station" relation=coordinates evidence=$record.left value="A research station on an island."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="Alder Research Station" right_label="Jonah Finch" left_status=found right_status=ambiguous left_value="A research station on an island." right_value="Several indexed matches were found. Which one did you mean?"
@expected.render cnl.render input=$expected.comparison input=$template.comparison.incomplete
```
