---
id: "syntax_to_plan/bounded-description/determiner-keeps-literal-title-and-proves-fallback"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/determiner-keeps-literal-title-and-proves-fallback"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a two-sentence description of the Great Barrier Reef."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="two" dependent="sentence" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal dependent="the" dependent="Great" dependent="Barrier" head="Reef"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$description artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="the Great Barrier Reef"
@bound plan.output_bound goal=$goal source=$description unit=sentence min=2 max=2
@alternate plan.label_alternative goal=$goal nominal=$subject article="the" label="Great Barrier Reef"
```
