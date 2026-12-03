---
id: "syntax_to_plan/artifact-output-bound/named-role-with-compound-bound"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/named-role-with-compound-bound"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a 4-sentence story about a hero named Mira."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="a" dependent="4" dependent="sentence"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="hero" dependent="a"
@name.clause syntax.clause form=nonfinite verb="named" complement=$name
@name syntax.nominal head="Mira"
@name.link syntax.relation from=$topic to=$name.clause
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$artifact artifact=story topic="a hero" topic_source=$topic name_source=$name
@bound plan.output_bound goal=$goal source=$artifact unit=sentence min=4 max=4
@actor plan.actor_binding goal=$goal domain=named_character actor="Mira" role="a hero"
```
