---
id: "tool_execution/pair-unequal-evidence/cafe"
stage: "tool_execution"
family: "pair-unequal-evidence"
origin: "eval/stages/cases.mjs#tool_execution/pair-unequal-evidence/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@record.right.b kb.record label="Ada Rivera" relation=description value="The description was indexed for Ada Rivera." source=archive source_id="fixture:record.right.b"
@record.left kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Ada Rivera" relation=description value="The description was indexed for Ada Rivera." source=fixture source_id="fixture:record.right.a"
@record.decoy kb.record label="Ada Rivera" relation=population value="200" source=fixture source_id="fixture:record.decoy"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description right_label="Ada Rivera"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Ada Rivera" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@request.right tool.lookup input=$right
@request.left tool.lookup input=$left
```

## Result

### Variant 1

```sop
@record.left kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.left"
@record.right.a kb.record label="Ada Rivera" relation=description value="The description was indexed for Ada Rivera." source=fixture source_id="fixture:record.right.a"
@record.right.b kb.record label="Ada Rivera" relation=description value="The description was indexed for Ada Rivera." source=archive source_id="fixture:record.right.b"
@expected.left tool.result status=found step=$left label="Café Meridian" relation=description evidence=$record.left value="The café serves “house blend” coffee."
@expected.right tool.result status=found step=$right label="Ada Rivera" relation=description evidence=$record.right.a evidence=$record.right.b value="The description was indexed for Ada Rivera."
```
