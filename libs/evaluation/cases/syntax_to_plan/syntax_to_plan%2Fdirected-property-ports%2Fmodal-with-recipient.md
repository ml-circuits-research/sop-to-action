---
id: "syntax_to_plan/directed-property-ports/modal-with-recipient"
stage: "syntax_to_plan"
family: "directed-property-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-property-ports/modal-with-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="A directed request."
@clause syntax.clause form=interrogative verb="tell" auxiliary="would" subject=$actor complement=$recipient complement=$property
@actor syntax.nominal head="you"
@recipient syntax.nominal head="us"
@property syntax.nominal dependent="the" head="currency"
@entity syntax.nominal head="Japan"
@of syntax.relation from=$property to=$entity marker="of"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause property_source=$of relation=currency label="Japan"
```
