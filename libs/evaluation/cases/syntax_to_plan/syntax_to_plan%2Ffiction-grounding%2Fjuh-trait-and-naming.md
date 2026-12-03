---
id: "syntax_to_plan/fiction-grounding/juh-trait-and-naming"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/juh-trait-and-naming"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="make a little story about a nice person named Juh"
@request syntax.clause form=imperative verb="make" complement=$object
@object syntax.nominal head="story" dependent="a" dependent="little"
@topic syntax.nominal head="person" dependent="a" dependent="nice"
@about syntax.relation marker="about" from=$object to=$topic
@name.clause syntax.clause form=nonfinite verb="named" complement=$name
@name syntax.nominal head="Juh"
@name.link syntax.relation from=$topic to=$name.clause
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="a nice person" topic_source=$topic count=1 size=brief name_source=$name
@actor plan.actor_binding goal=$goal domain=named_character actor="Juh" role="a nice person"
```
