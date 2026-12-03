---
id: "syntax_to_plan/sequence-shape/fragment-rate-with-negative-sample"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/sequence-shape/fragment-rate-with-negative-sample"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=fragment complement=$rate
@rate syntax.nominal head="rate"
@of syntax.relation from=$rate to=$change marker="of"
@change syntax.nominal head="change"
@turn.input turn.input text="Rate of change [-3, 1, 2.5]"
```

## Result

### Variant 1

```sop
@goal plan.sequence_goal source=$q operation=differences anchor="change" extended_anchor="change of"
```
