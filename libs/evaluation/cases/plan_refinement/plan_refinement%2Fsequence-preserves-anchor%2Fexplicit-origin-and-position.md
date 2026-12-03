---
id: "plan_refinement/sequence-preserves-anchor/explicit-origin-and-position"
stage: "plan_refinement"
family: "sequence-preserves-anchor"
origin: "eval/stages/transfer-cases.mjs#plan_refinement/sequence-preserves-anchor/explicit-origin-and-position"
variants: [{"name":"Expected output","mode":"pattern","absent":{"plan":["extended_anchor"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=interrogative verb="is" subject=$sequence complement=$question complement=$ordinal
@question syntax.nominal head="What"
@sequence syntax.nominal head="sequence"
@ordinal syntax.nominal dependent="the" dependent="6th" head="value"
@start syntax.clause form=declarative verb="starts" subject=$sequence
@at syntax.relation marker="at" from=$start to=$index
@index syntax.nominal head="index"
@initial syntax.relation from=$index to=$signed
@signed syntax.nominal head="-3"
@goal plan.sequence_goal source=$q operation=project anchor="sequence" position=6 start=-3 explicit_start=true
```

## Result

### Variant 1

```sop
@plan plan.sequence goal=$goal source=$q operation=project anchor="sequence" position=6 start=-3 explicit_start=true
```
