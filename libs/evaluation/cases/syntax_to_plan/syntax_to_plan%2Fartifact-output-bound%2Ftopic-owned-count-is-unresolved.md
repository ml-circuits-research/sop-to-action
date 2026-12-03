---
id: "syntax_to_plan/artifact-output-bound/topic-owned-count-is-unresolved"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/topic-owned-count-is-unresolved"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a story about a hero named Mira in four sentences."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="a"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="hero" dependent="a"
@name.clause syntax.clause form=nonfinite verb="named" complement=$name
@name syntax.nominal head="Mira"
@name.link syntax.relation from=$topic to=$name.clause
@count syntax.relation marker="in" from=$topic to=$quantity
@quantity syntax.nominal head="sentences" dependent="four"
```

## Result

### Variant 1

```sop
# empty
```
