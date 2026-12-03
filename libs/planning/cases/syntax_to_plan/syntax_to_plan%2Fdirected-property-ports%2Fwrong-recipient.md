---
id: "syntax_to_plan/directed-property-ports/wrong-recipient"
stage: "syntax_to_plan"
family: "directed-property-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-property-ports/wrong-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="A directed request."
@clause syntax.clause form=imperative verb="tell" complement=$recipient complement=$property
@recipient syntax.nominal head="them"
@property syntax.nominal dependent="the" head="currency"
@entity syntax.nominal head="Japan"
@of syntax.relation from=$property to=$entity marker="of"
```

## Result

### Variant 1

```sop
# empty
```
