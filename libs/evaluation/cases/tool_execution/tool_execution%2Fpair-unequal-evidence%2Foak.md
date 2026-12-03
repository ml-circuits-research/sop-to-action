---
id: "tool_execution/pair-unequal-evidence/oak"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Iris Okafor" relation=description value="The description was indexed for Iris Okafor." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Iris Okafor" relation=description value="The description was indexed for Iris Okafor." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Iris Okafor" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Iris Okafor" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="Oak" relation=description value="An oak can grow for several centuries." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Iris Okafor" relation=description value="The description was indexed for Iris Okafor." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Iris Okafor" relation=description value="The description was indexed for Iris Okafor." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="Oak" relation=description evidence=$record.left value="An oak can grow for several centuries."
@expected.right tool.result status=found step=$right label="Iris Okafor" relation=description evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Iris Okafor."
```
