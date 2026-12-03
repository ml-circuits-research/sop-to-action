---
id: "tool_execution/pair-unequal-evidence/beacon"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Avery Chen" relation=coordinates value="The description was indexed for Avery Chen." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Avery Chen" relation=coordinates value="The description was indexed for Avery Chen." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Avery Chen" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates right_label="Avery Chen"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Avery Chen" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Avery Chen" relation=coordinates value="The description was indexed for Avery Chen." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Avery Chen" relation=coordinates value="The description was indexed for Avery Chen." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="Beacon No. 7" relation=coordinates evidence=$record.left value="The beacon marks the eastern channel."
@expected.right tool.result status=found step=$right label="Avery Chen" relation=coordinates evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Avery Chen."
```
