---
id: "syntax_to_plan/artifact-shared-grammar/sole-object-licenses-ambiguous-clause-topic"
stage: "syntax_to_plan"
family: "artifact-shared-grammar"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-shared-grammar/sole-object-licenses-ambiguous-clause-topic"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Create an outline about bird migration."
@request syntax.clause form=imperative verb="Create" complement=$object
@object syntax.nominal head="outline" dependent="an"
@link syntax.relation from=$request to=$topic marker="about" attachment=ambiguous
@topic syntax.nominal head="migration" dependent="bird"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=outline topic="bird migration" topic_source=$topic
```
