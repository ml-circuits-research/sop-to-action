---
id: "syntax_to_plan/artifact-shared-grammar/fiction-topic-with-article"
stage: "syntax_to_plan"
family: "artifact-shared-grammar"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-shared-grammar/fiction-topic-with-article"
variants: [{"name":"Expected output","mode":"pattern","absent":{"goal":["count"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a story about a lost telescope."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a"
@link syntax.relation from=$object to=$topic marker="about"
@topic syntax.nominal head="telescope" dependent="a" dependent="lost"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="a lost telescope" topic_source=$topic
```
