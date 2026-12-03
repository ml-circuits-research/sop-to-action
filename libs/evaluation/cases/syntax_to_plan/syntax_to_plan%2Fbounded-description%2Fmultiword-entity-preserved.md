---
id: "syntax_to_plan/bounded-description/multiword-entity-preserved"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/multiword-entity-preserved"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a 2-sentence description of New York City."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="2" dependent="sentence" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal dependent="New" dependent="York" head="City"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$description artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="New York City"
@bound plan.output_bound goal=$goal source=$description unit=sentence min=2 max=2
```
