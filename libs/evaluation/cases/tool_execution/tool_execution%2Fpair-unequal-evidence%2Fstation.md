---
id: "tool_execution/pair-unequal-evidence/station"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Jonah Finch" relation=coordinates value="The description was indexed for Jonah Finch." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Jonah Finch" relation=coordinates value="The description was indexed for Jonah Finch." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Jonah Finch" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates right_label="Jonah Finch"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Jonah Finch" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Jonah Finch" relation=coordinates value="The description was indexed for Jonah Finch." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Jonah Finch" relation=coordinates value="The description was indexed for Jonah Finch." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="Alder Research Station" relation=coordinates evidence=$record.left value="A research station on an island."
@expected.right tool.result status=found step=$right label="Jonah Finch" relation=coordinates evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Jonah Finch."
```
