---
id: "syntax_to_plan/sequence-shape/percentage-heading"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/sequence-shape/percentage-heading"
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
@turn.input turn.input text="Percentage change [5, 0, 20]"
```

## Result

### Variant 1

```sop
@goal plan.sequence_goal source=$q operation=percentages anchor="change" extended_anchor="change of"
```
