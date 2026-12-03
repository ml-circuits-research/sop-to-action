---
id: "syntax_to_plan/artifact-shared-grammar/science-list-with-word-count"
stage: "syntax_to_plan"
family: "artifact-shared-grammar"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-shared-grammar/science-list-with-word-count"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Create five lists about native bees."
@request syntax.clause form=imperative verb="Create" complement=$object
@object syntax.nominal head="lists" dependent="five"
@link syntax.relation from=$object to=$topic marker="about"
@topic syntax.nominal head="bees" dependent="native"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=list count=5 topic="native bees" topic_source=$topic
```
