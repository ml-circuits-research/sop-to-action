---
id: "tool_execution/pair-unequal-evidence/harbor"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Amelia Reed" relation=description value="The description was indexed for Amelia Reed." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Amelia Reed" relation=description value="The description was indexed for Amelia Reed." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Amelia Reed" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description right_label="Amelia Reed"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Amelia Reed" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Amelia Reed" relation=description value="The description was indexed for Amelia Reed." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Amelia Reed" relation=description value="The description was indexed for Amelia Reed." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="North Harbor" relation=description evidence=$record.left value="A sheltered harbor near the lighthouse."
@expected.right tool.result status=found step=$right label="Amelia Reed" relation=description evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Amelia Reed."
```
