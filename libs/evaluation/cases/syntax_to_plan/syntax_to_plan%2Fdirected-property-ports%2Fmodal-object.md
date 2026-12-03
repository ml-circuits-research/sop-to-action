---
id: "syntax_to_plan/directed-property-ports/modal-object"
stage: "syntax_to_plan"
family: "directed-property-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-property-ports/modal-object"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="A directed request."
@clause syntax.clause form=interrogative verb="IDENTIFY" auxiliary="Could" subject=$actor complement=$property
@actor syntax.nominal head="you"
@property syntax.nominal dependent="the" head="country"
@entity syntax.nominal head="Japan"
@of syntax.relation from=$property to=$entity marker="of"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause property_source=$of relation=country label="Japan"
```
