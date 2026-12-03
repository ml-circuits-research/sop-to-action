---
id: "syntax_to_plan/artifact-scope/reported-imperative"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/reported-imperative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="She requested: Write a story."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a"
@reported syntax.clause form=declarative verb="requested"
@reported.command syntax.relation from=$reported to=$request
```

## Result

### Variant 1

```sop
# empty
```
