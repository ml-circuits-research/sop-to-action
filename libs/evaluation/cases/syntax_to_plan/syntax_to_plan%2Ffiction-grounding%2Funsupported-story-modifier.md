---
id: "syntax_to_plan/fiction-grounding/unsupported-story-modifier"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/unsupported-story-modifier"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a short horror story about rabbits."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a" dependent="short" dependent="horror"
@about syntax.relation marker="about" from=$object to=$topic
@topic syntax.nominal head="rabbits"
```

## Result

### Variant 1

```sop
# empty
```
