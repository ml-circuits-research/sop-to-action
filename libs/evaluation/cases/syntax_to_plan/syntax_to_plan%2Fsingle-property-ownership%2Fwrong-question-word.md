---
id: "syntax_to_plan/single-property-ownership/wrong-question-word"
stage: "syntax_to_plan"
family: "single-property-ownership"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/single-property-ownership/wrong-question-word"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.nominal head="Who"
@property syntax.nominal dependent="the" head="capital"
@entity syntax.nominal head="Portugal"
@clause syntax.clause form=interrogative verb="is" subject=$property complement=$q
@of syntax.relation from=$property to=$entity marker="of"
```

## Result

### Variant 1

```sop
# empty
```
