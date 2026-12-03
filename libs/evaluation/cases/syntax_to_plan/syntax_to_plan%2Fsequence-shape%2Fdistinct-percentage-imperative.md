---
id: "syntax_to_plan/sequence-shape/distinct-percentage-imperative"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/sequence-shape/distinct-percentage-imperative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Compute" complement=$change
@change syntax.nominal dependent="the" dependent="percentage" head="change"
@turn.input turn.input text="Compute the percentage change [10, 15, 0]"
```

## Result

### Variant 1

```sop
@goal plan.sequence_goal source=$q operation=percentages anchor="change" extended_anchor="change of"
```
