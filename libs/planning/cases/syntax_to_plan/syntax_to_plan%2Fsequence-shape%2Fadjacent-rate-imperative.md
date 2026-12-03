---
id: "syntax_to_plan/sequence-shape/adjacent-rate-imperative"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/sequence-shape/adjacent-rate-imperative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Find" complement=$request
@request syntax.nominal dependent="the" head="rate"
@of syntax.relation marker="of" from=$request to=$change
@change syntax.nominal head="change"
@turn.input turn.input text="Find the rate of change [-3, 4, 4]"
```

## Result

### Variant 1

```sop
@goal plan.sequence_goal source=$q operation=differences anchor="change" extended_anchor="change of"
```
