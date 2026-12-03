---
id: "syntax_to_plan/artifact-scope/unrecognized-object-role"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/unrecognized-object-role"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Draw a story."
@request syntax.clause form=imperative verb="Draw" complement=$object
@object syntax.nominal head="story" dependent="a"
```

## Result

### Variant 1

```sop
# empty
```
