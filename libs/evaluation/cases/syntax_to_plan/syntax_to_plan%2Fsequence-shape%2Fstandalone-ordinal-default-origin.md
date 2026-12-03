---
id: "syntax_to_plan/sequence-shape/standalone-ordinal-default-origin"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/sequence-shape/standalone-ordinal-default-origin"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Compute" complement=$ordinal
@ordinal syntax.nominal dependent="the" dependent="8th" head="value"
@of syntax.relation marker="of" from=$ordinal to=$sequence
@sequence syntax.nominal head="sequence"
@turn.input turn.input text="Compute the 8th value of the sequence [2, 5, 8]."
```

## Result

### Variant 1

```sop
@goal plan.sequence_goal source=$q operation=project anchor="sequence" position=8 start=1 explicit_start=false
```
