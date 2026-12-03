---
id: "syntax_to_plan/directed-property-ports/data-declared-verb"
stage: "syntax_to_plan"
family: "directed-property-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-property-ports/data-declared-verb"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="A directed request."
@clause syntax.clause form=imperative verb="specify" complement=$property
@property syntax.nominal dependent="the" head="currency"
@entity syntax.nominal head="Japan"
@of syntax.relation from=$property to=$entity marker="of"
@new ground.request_form layout=object operation=property verb="specify"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause property_source=$of relation=currency label="Japan"
```
