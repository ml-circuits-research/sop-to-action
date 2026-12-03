---
id: "syntax_to_plan/bounded-description/postposed-owned-bound"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/postposed-owned-bound"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a description of Saturn in two sentences."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal head="Saturn"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal dependent="two" head="sentences"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$description artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="Saturn"
@bound plan.output_bound goal=$goal source=$quantity unit=sentence min=2 max=2
```
