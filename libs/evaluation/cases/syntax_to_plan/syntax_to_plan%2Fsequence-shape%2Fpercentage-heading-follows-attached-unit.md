---
id: "syntax_to_plan/sequence-shape/percentage-heading-follows-attached-unit"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/sequence-shape/percentage-heading-follows-attached-unit"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=fragment complement=$request
@request syntax.nominal dependent="Percentage" head="change"
@units syntax.nominal head="week"
@per syntax.relation marker="per" from=$request to=$units
@turn.input turn.input text="Percentage change per week [5, 0, 20]"
```

## Result

### Variant 1

```sop
# empty
```
