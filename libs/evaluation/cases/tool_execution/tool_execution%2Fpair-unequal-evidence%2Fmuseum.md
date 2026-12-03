---
id: "tool_execution/pair-unequal-evidence/museum"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Theo Price" relation=founded value="The description was indexed for Theo Price." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Theo Price" relation=founded value="The description was indexed for Theo Price." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Theo Price" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded right_label="Theo Price"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="River History Museum" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Theo Price" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="River History Museum" relation=founded value="The sign reads \"Local history\" #17." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Theo Price" relation=founded value="The description was indexed for Theo Price." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Theo Price" relation=founded value="The description was indexed for Theo Price." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="River History Museum" relation=founded evidence=$record.left value="The sign reads \"Local history\" #17."
@expected.right tool.result status=found step=$right label="Theo Price" relation=founded evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Theo Price."
```
