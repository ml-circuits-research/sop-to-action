---
id: "syntax_to_plan/description-wrappers/extended-definition-remains-unresolved"
stage: "syntax_to_plan"
family: "description-wrappers"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-wrappers/extended-definition-remains-unresolved"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Provide me with the extended definition of permafrost."
@request syntax.clause form=imperative verb="Provide" complement=$recipient
@recipient syntax.nominal head="me"
@wrapper syntax.nominal head="definition" dependent="the" dependent="extended"
@subject syntax.nominal head="permafrost"
@with syntax.relation marker="with" from=$request to=$wrapper
@of syntax.relation marker="of" from=$wrapper to=$subject
```

## Result

### Variant 1

```sop
# empty
```
