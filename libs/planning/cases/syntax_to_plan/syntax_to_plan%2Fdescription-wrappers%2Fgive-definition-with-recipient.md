---
id: "syntax_to_plan/description-wrappers/give-definition-with-recipient"
stage: "syntax_to_plan"
family: "description-wrappers"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-wrappers/give-definition-with-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give me a definition of permafrost."
@request syntax.clause form=imperative verb="Give" complement=$recipient complement=$wrapper
@recipient syntax.nominal head="me"
@wrapper syntax.nominal head="definition" dependent="a"
@subject syntax.nominal head="permafrost"
@of syntax.relation marker="of" from=$wrapper to=$subject
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=kind_definition label="permafrost"
```
