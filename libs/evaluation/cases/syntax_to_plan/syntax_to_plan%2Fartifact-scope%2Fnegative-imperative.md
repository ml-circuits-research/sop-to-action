---
id: "syntax_to_plan/artifact-scope/negative-imperative"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/negative-imperative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Do not write a story."
@request syntax.clause form=imperative verb="Write" complement=$object auxiliary="do" negation="not"
@object syntax.nominal head="story" dependent="a"
```

## Result

### Variant 1

```sop
# empty
```
