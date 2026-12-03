---
id: "syntax_to_plan/fiction-grounding/orin-trait-with-simple-attachment"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/orin-trait-with-simple-attachment"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a short story about a kind person named Orin."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a" dependent="short"
@topic syntax.nominal head="person" dependent="a" dependent="kind"
@about syntax.relation marker="about" from=$request to=$topic attachment=ambiguous
@name.clause syntax.clause form=nonfinite verb="named" complement=$name
@name syntax.nominal head="Orin"
@name.link syntax.relation from=$topic to=$name.clause
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="a kind person" topic_source=$topic count=1 size=brief name_source=$name
@actor plan.actor_binding goal=$goal domain=named_character actor="Orin" role="a kind person"
```
