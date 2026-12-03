---
id: "realization/sequence-template-rendering/retain-differences-and-position"
stage: "realization"
family: "sequence-template-rendering"
origin: "eval/stages/computation-cases.mjs#realization/sequence-template-rendering/retain-differences-and-position"
inputOrder: ["q","turn.input","goal","plan","call","result","chosen","render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@chosen cnl.template status=sequence_no_model pattern="Differences: {differences}. What rule gives position {position}?"
```

## Request

```sop
@q syntax.clause form=imperative verb="Find"
@turn.input turn.input text="Find the 7th value of the sequence [3, 5, 12, 17]."
@goal plan.sequence_goal source=$q operation=project anchor="sequence" position=7 start=1 explicit_start=false
@plan plan.sequence goal=$goal source=$q operation=project anchor="sequence" position=7 start=1 explicit_start=false
@call tool.sequence input=$plan input=$turn.input
@result tool.sequence_result invocation=$call status=sequence_no_model start="1" position="7" index="7" differences="2, 7, 5"
@render cnl.render input=$result input=$chosen
```

## Result

### Variant 1

```sop
@reply chat.reply source=$result template=$chosen result=sequence_no_model text="Differences: 2, 7, 5. What rule gives position 7?"
```
