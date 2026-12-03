---
id: "syntax_to_plan/description-boundaries/creation-keeps-the-artifact-plan"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/creation-keeps-the-artifact-plan"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Create an outline about sea ice."
@request syntax.clause form=imperative verb="Create" complement=$object
@object syntax.nominal head="outline" dependent="an"
@subject syntax.nominal head="ice" dependent="sea"
@about syntax.relation marker="about" from=$object to=$subject
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=outline topic="sea ice" topic_source=$subject
```
