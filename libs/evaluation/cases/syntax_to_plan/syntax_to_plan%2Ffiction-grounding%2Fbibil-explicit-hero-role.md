---
id: "syntax_to_plan/fiction-grounding/bibil-explicit-hero-role"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/bibil-explicit-hero-role"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Make a small story about an hero called Bibil"
@request syntax.clause form=imperative verb="Make" complement=$object
@object syntax.nominal head="story" dependent="a" dependent="small"
@topic syntax.nominal head="hero" dependent="an"
@about syntax.relation marker="about" from=$object to=$topic
@name.clause syntax.clause form=nonfinite verb="called" complement=$name
@name syntax.nominal head="Bibil"
@name.link syntax.relation from=$topic to=$name.clause
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="an hero" topic_source=$topic count=1 size=brief name_source=$name
@actor plan.actor_binding goal=$goal domain=named_character actor="Bibil" role="a hero"
```
