---
id: "syntax_to_plan/sequence-shape/two-rate-operands-not-a-single-series"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/sequence-shape/two-rate-operands-not-a-single-series"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Find" complement=$request complement=$competing
@request syntax.nominal dependent="the" head="rate"
@of syntax.relation marker="of" from=$request to=$change
@change syntax.nominal head="change"
@competing syntax.nominal head="alternative"
@turn.input turn.input text="Find the rate of change [-3, 4, 4] and the alternative [5, 2]."
```

## Result

### Variant 1

```sop
# empty
```
