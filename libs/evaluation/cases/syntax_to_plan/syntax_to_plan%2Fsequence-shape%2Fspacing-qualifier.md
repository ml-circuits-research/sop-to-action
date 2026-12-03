---
id: "syntax_to_plan/sequence-shape/spacing-qualifier"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/sequence-shape/spacing-qualifier"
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
@units syntax.nominal head="hour"
@per syntax.relation from=$change to=$units marker="per"
@turn.input turn.input text="Rate of change per hour [-3, 1, 2.5]"
```

## Result

### Variant 1

```sop
# empty
```
