---
id: "syntax_to_plan/sequence-shape/ordinal-relation-reversed"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/sequence-shape/ordinal-relation-reversed"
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
@of syntax.relation marker="of" from=$sequence to=$ordinal
@sequence syntax.nominal head="sequence"
@turn.input turn.input text="Compute the 8th value of the sequence [2, 5, 8]."
```

## Result

### Variant 1

```sop
# empty
```
