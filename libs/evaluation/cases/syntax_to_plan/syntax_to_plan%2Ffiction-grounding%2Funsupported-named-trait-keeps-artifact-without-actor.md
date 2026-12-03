---
id: "syntax_to_plan/fiction-grounding/unsupported-named-trait-keeps-artifact-without-actor"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/unsupported-named-trait-keeps-artifact-without-actor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a short story about a cruel person named Tavi."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a" dependent="short"
@topic syntax.nominal head="person" dependent="a" dependent="cruel"
@about syntax.relation marker="about" from=$object to=$topic
@name.clause syntax.clause form=nonfinite verb="named" complement=$name
@name syntax.nominal head="Tavi"
@name.link syntax.relation from=$topic to=$name.clause
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="a cruel person" topic_source=$topic count=1 size=brief name_source=$name
```
