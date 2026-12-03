---
id: "syntax_to_plan/bounded-description/indefinite-article-has-no-bounded-title-alternative"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/indefinite-article-has-no-bounded-title-alternative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a two-sentence description of a moon."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="two" dependent="sentence" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal dependent="a" head="moon"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$description artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="a moon"
@bound plan.output_bound goal=$goal source=$description unit=sentence min=2 max=2
```
