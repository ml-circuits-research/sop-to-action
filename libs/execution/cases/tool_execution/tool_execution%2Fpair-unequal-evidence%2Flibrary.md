---
id: "tool_execution/pair-unequal-evidence/library"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Nora Vale" relation=founded value="The description was indexed for Nora Vale." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Nora Vale" relation=founded value="The description was indexed for Nora Vale." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Nora Vale" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded right_label="Nora Vale"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Nora Vale" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="Maple Street Public Library" relation=founded value="The library opened in 1932." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Nora Vale" relation=founded value="The description was indexed for Nora Vale." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Nora Vale" relation=founded value="The description was indexed for Nora Vale." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="Maple Street Public Library" relation=founded evidence=$record.left value="The library opened in 1932."
@expected.right tool.result status=found step=$right label="Nora Vale" relation=founded evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Nora Vale."
```
