---
id: "syntax_to_plan/artifact-scope/unrelated-nominal"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/unrelated-nominal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a story about the moon."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a"
@link syntax.relation from=$object to=$topic marker="about"
@topic syntax.nominal head="moon" dependent="the"
@extra syntax.nominal head="unresolved"
```

## Result

### Variant 1

```sop
# empty
```
