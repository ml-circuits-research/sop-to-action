---
id: "result_to_reply/pair-found/greenhouse"
stage: "result_to_reply"
family: "pair-found"
origin: "eval/stages/cases.mjs#result_to_reply/pair-found/greenhouse"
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
@right.result tool.result status=found step=$right label="Samira Lloyd" relation=coordinates evidence=$record.right value="Indexed for Samira Lloyd."
@left.result tool.result status=found step=$left label="East-Side Greenhouse" relation=coordinates evidence=$record.left value="It grows orchids, ferns, and mosses."
```

## Result

### Variant 1

```sop
@expected.comparison cnl.comparison status=found pair=$pair left_result=$left.result right_result=$right.result left_label="East-Side Greenhouse" right_label="Samira Lloyd" left_status=found right_status=found left_value="It grows orchids, ferns, and mosses." right_value="Indexed for Samira Lloyd."
@expected.render cnl.render input=$expected.comparison input=$template.comparison.found
```
