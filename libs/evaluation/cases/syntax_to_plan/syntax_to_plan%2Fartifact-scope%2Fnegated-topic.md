---
id: "syntax_to_plan/artifact-scope/negated-topic"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/negated-topic"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a story, not about a telescope."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a"
@link syntax.relation from=$object to=$topic marker="about" negation="not"
@topic syntax.nominal head="telescope" dependent="a"
```

## Result

### Variant 1

```sop
# empty
```
