---
id: "syntax_to_plan/artifact-shared-grammar/language-quiz-retains-artifact-kind"
stage: "syntax_to_plan"
family: "artifact-shared-grammar"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-shared-grammar/language-quiz-retains-artifact-kind"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Generate 1 quiz about irregular verbs."
@request syntax.clause form=imperative verb="Generate" complement=$object
@object syntax.nominal head="quiz" dependent="1"
@link syntax.relation from=$object to=$topic marker="about"
@topic syntax.nominal head="verbs" dependent="irregular"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=quiz count=1 topic="irregular verbs" topic_source=$topic
```
