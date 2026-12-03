---
id: "result_to_reply/pair-ambiguous/library"
stage: "result_to_reply"
family: "pair-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/pair-ambiguous/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Maple Street Public Library?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded right_label="Nora Vale"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Nora Vale" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.left"
@record.right kb.record label="Nora Vale" relation=founded value="Indexed for Nora Vale." source=fixture source_id="fixture:record.right"
@record.conflict kb.record label="Nora Vale" relation=founded value="Conflicting entry." source=archive source_id="fixture:record.conflict"
@right.result tool.result status=ambiguous step=$right label="Nora Vale" relation=founded evidence=$record.conflict evidence=$record.right
@left.result tool.result status=found step=$left label="Maple Street Public Library" relation=founded evidence=$record.left value="The library opened in 1932."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="Maple Street Public Library" right_label="Nora Vale" left_status=found right_status=ambiguous left_value="The library opened in 1932." right_value="Several indexed matches were found. Which one did you mean?"
@expected.render cnl.render input=$expected.comparison input=$template.comparison.incomplete
```
