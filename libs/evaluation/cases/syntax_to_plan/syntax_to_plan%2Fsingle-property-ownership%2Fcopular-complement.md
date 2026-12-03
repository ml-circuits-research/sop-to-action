---
id: "syntax_to_plan/single-property-ownership/copular-complement"
stage: "syntax_to_plan"
family: "single-property-ownership"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/single-property-ownership/copular-complement"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@entity syntax.nominal head="Portugal"
@clause syntax.clause form=interrogative verb="is" subject=$property complement=$q
@of syntax.relation from=$property to=$entity marker="of"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause property_source=$of relation=capital label="Portugal"
```
