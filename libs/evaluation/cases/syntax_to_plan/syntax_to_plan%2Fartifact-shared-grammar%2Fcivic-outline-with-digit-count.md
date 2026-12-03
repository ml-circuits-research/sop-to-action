---
id: "syntax_to_plan/artifact-shared-grammar/civic-outline-with-digit-count"
stage: "syntax_to_plan"
family: "artifact-shared-grammar"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-shared-grammar/civic-outline-with-digit-count"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Create 12 outlines about municipal budgets."
@request syntax.clause form=imperative verb="Create" complement=$object
@object syntax.nominal head="outlines" dependent="12"
@link syntax.relation from=$request to=$topic marker="about"
@topic syntax.nominal head="budgets" dependent="municipal"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=outline count=12 topic="municipal budgets" topic_source=$topic
```
