---
id: "tool_execution/pair-unequal-evidence/greenhouse"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Samira Lloyd" relation=coordinates value="The description was indexed for Samira Lloyd." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Samira Lloyd" relation=coordinates value="The description was indexed for Samira Lloyd." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Samira Lloyd" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates right_label="Samira Lloyd"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Samira Lloyd" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Samira Lloyd" relation=coordinates value="The description was indexed for Samira Lloyd." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Samira Lloyd" relation=coordinates value="The description was indexed for Samira Lloyd." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="East-Side Greenhouse" relation=coordinates evidence=$record.left value="It grows orchids, ferns, and mosses."
@expected.right tool.result status=found step=$right label="Samira Lloyd" relation=coordinates evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Samira Lloyd."
```
