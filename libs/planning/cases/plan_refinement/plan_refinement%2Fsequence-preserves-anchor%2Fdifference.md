---
id: "plan_refinement/sequence-preserves-anchor/difference"
stage: "plan_refinement"
family: "sequence-preserves-anchor"
origin: "eval/stages/computation-cases.mjs#plan_refinement/sequence-preserves-anchor/difference"
variants: [{"name":"Expected output","mode":"pattern","absent":{"plan":["start","position"]}}]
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
```

## Result

### Variant 1

```sop
@plan plan.sequence goal=$goal source=$q operation=differences anchor="change" extended_anchor="change of"
```
