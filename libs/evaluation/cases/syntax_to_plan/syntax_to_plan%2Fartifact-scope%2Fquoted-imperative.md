---
id: "syntax_to_plan/artifact-scope/quoted-imperative"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/quoted-imperative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="“Write a story.”"
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a"
```

## Result

### Variant 1

```sop
# empty
```
