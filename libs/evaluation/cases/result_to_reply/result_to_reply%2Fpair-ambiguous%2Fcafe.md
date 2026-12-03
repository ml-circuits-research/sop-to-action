---
id: "result_to_reply/pair-ambiguous/cafe"
stage: "result_to_reply"
family: "pair-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/pair-ambiguous/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Café Meridian?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description right_label="Ada Rivera"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Ada Rivera" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.left"
@record.right kb.record label="Ada Rivera" relation=description value="Indexed for Ada Rivera." source=fixture source_id="fixture:record.right"
@record.conflict kb.record label="Ada Rivera" relation=description value="Conflicting entry." source=archive source_id="fixture:record.conflict"
@right.result tool.result status=ambiguous step=$right label="Ada Rivera" relation=description evidence=$record.conflict evidence=$record.right
@left.result tool.result status=found step=$left label="Café Meridian" relation=description evidence=$record.left value="The café serves “house blend” coffee."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="Café Meridian" right_label="Ada Rivera" left_status=found right_status=ambiguous left_value="The café serves “house blend” coffee." right_value="Several indexed matches were found. Which one did you mean?"
@expected.render cnl.render input=$expected.comparison input=$template.comparison.incomplete
```
