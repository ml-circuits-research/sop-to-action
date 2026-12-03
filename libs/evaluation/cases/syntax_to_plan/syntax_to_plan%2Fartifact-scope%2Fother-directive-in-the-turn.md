---
id: "syntax_to_plan/artifact-scope/other-directive-in-the-turn"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/other-directive-in-the-turn"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a story after you revise the list."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a"
@another syntax.clause form=nonfinite verb="revise"
@sequence syntax.relation from=$request to=$another marker="after"
```

## Result

### Variant 1

```sop
# empty
```
