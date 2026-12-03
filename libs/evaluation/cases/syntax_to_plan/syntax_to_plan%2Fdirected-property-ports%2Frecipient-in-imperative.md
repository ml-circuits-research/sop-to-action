---
id: "syntax_to_plan/directed-property-ports/recipient-in-imperative"
stage: "syntax_to_plan"
family: "directed-property-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-property-ports/recipient-in-imperative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="A directed request."
@clause syntax.clause form=imperative verb="give" complement=$recipient complement=$property
@recipient syntax.nominal head="me"
@property syntax.nominal dependent="the" head="author"
@entity syntax.nominal head="Japan"
@of syntax.relation from=$property to=$entity marker="of"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause property_source=$of relation=author label="Japan"
```
