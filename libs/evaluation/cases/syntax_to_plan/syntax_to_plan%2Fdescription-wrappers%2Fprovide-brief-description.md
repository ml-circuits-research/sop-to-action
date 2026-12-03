---
id: "syntax_to_plan/description-wrappers/provide-brief-description"
stage: "syntax_to_plan"
family: "description-wrappers"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-wrappers/provide-brief-description"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Provide a brief description of permafrost."
@request syntax.clause form=imperative verb="Provide" complement=$wrapper
@wrapper syntax.nominal head="description" dependent="a" dependent="brief"
@subject syntax.nominal head="permafrost"
@of syntax.relation marker="of" from=$wrapper to=$subject
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$wrapper artifact=description
@bound plan.output_bound goal=$goal source=$wrapper unit=sentence min=1 max=2 policy=$description.length_brief
@binding plan.description_subject goal=$goal source=$subject label="permafrost"
```
