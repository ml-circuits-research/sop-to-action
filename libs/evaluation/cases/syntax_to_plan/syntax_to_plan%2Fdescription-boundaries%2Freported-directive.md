---
id: "syntax_to_plan/description-boundaries/reported-directive"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/reported-directive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="She said: Describe a mirage."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="mirage" dependent="a"
@report syntax.clause form=declarative verb="said"
@reported syntax.relation from=$report to=$request
```

## Result

### Variant 1

```sop
# empty
```
