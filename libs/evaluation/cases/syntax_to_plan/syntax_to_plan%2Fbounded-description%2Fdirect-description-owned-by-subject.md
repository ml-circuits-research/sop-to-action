---
id: "syntax_to_plan/bounded-description/direct-description-owned-by-subject"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/direct-description-owned-by-subject"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Describe Ganymede in two sentences."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="Ganymede"
@count syntax.relation marker="in" from=$subject to=$quantity
@quantity syntax.nominal dependent="two" head="sentences"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$subject artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="Ganymede"
@bound plan.output_bound goal=$goal source=$quantity unit=sentence min=2 max=2
```
