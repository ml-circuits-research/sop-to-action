---
id: "syntax_to_plan/bounded-description/direct-description-explicit-clause-bound"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/direct-description-explicit-clause-bound"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Describe Mars in exactly 2 sentences."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="Mars"
@count syntax.relation marker="in" from=$request to=$quantity
@quantity syntax.nominal dependent="exactly" dependent="2" head="sentences"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$subject artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="Mars"
@bound plan.output_bound goal=$goal source=$quantity unit=sentence min=2 max=2
```
