---
id: "result_to_reply/pair-ambiguous/greenhouse"
stage: "result_to_reply"
family: "pair-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/pair-ambiguous/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is East-Side Greenhouse?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates right_label="Samira Lloyd"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Samira Lloyd" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@record.left kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.left"
@record.right kb.record label="Samira Lloyd" relation=coordinates value="Indexed for Samira Lloyd." source=fixture source_id="fixture:record.right"
@record.conflict kb.record label="Samira Lloyd" relation=coordinates value="Conflicting entry." source=archive source_id="fixture:record.conflict"
@right.result tool.result status=ambiguous step=$right label="Samira Lloyd" relation=coordinates evidence=$record.conflict evidence=$record.right
@left.result tool.result status=found step=$left label="East-Side Greenhouse" relation=coordinates evidence=$record.left value="It grows orchids, ferns, and mosses."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=incomplete pair=$pair left_result=$left.result right_result=$right.result left_label="East-Side Greenhouse" right_label="Samira Lloyd" left_status=found right_status=ambiguous left_value="It grows orchids, ferns, and mosses." right_value="Several indexed matches were found. Which one did you mean?"
@expected.render cnl.render input=$expected.comparison input=$template.comparison.incomplete
```
