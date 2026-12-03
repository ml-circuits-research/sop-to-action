---
id: "syntax_to_plan/fiction-grounding/ordinary-participant-cannot-be-topic"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/ordinary-participant-cannot-be-topic"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Tell me a story about me."
@request syntax.clause form=imperative verb="Tell" complement=$listener complement=$object
@listener syntax.nominal head="me"
@object syntax.nominal head="story" dependent="a"
@about syntax.relation marker="about" from=$object to=$listener
```

## Result

### Variant 1

```sop
# empty
```
