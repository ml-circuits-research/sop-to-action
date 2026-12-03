---
id: "plan_to_tool/sequence-binds-original-data/references"
stage: "plan_to_tool"
family: "sequence-binds-original-data"
origin: "eval/stages/computation-cases.mjs#plan_to_tool/sequence-binds-original-data/references"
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
@goal plan.sequence_goal source=$q operation=differences anchor="change" extended_anchor="change of"
@plan plan.sequence goal=$goal source=$q operation=differences anchor="change" extended_anchor="change of"
```

## Result

### Variant 1

```sop
@call tool.sequence input=$plan input=$turn.input
```
