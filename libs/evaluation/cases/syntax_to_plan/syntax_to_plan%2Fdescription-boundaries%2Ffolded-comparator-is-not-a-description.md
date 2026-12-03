---
id: "syntax_to_plan/description-boundaries/folded-comparator-is-not-a-description"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/folded-comparator-is-not-a-description"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe Python vs Ruby."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="Python vs Ruby"
```

## Result

### Variant 1

```sop
# empty
```
