---
id: "syntax_to_plan/directed-property-ports/conditional-modal"
stage: "syntax_to_plan"
family: "directed-property-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-property-ports/conditional-modal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="A directed request."
@clause syntax.clause form=interrogative verb="name" auxiliary="might" subject=$actor complement=$property
@actor syntax.nominal head="you"
@property syntax.nominal dependent="the" head="currency"
@entity syntax.nominal head="Japan"
@of syntax.relation from=$property to=$entity marker="of"
```

## Result

### Variant 1

```sop
# empty
```
