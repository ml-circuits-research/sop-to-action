---
id: "syntax_to_plan/directed-property-ports/conflicting-operation"
stage: "syntax_to_plan"
family: "directed-property-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-property-ports/conflicting-operation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="A directed request."
@clause syntax.clause form=imperative verb="name" complement=$property
@property syntax.nominal dependent="the" head="currency"
@entity syntax.nominal head="Japan"
@of syntax.relation from=$property to=$entity marker="of"
@conflict ground.request_form layout=object operation=term_definition verb="name"
```

## Result

### Variant 1

```sop
# empty
```
