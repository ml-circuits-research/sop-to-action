---
id: "syntax_to_plan/single-property-ownership/copular-subject-and-lexicon-extension"
stage: "syntax_to_plan"
family: "single-property-ownership"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/single-property-ownership/copular-subject-and-lexicon-extension"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.nominal head="Who"
@property syntax.nominal dependent="the" head="inventor"
@entity syntax.nominal head="Gauge"
@clause syntax.clause form=interrogative verb="is" subject=$q complement=$property
@of syntax.relation from=$property to=$entity marker="of"
@word ground.property word="inventor" question="who" relation=inventor
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause property_source=$of relation=inventor label="Gauge"
```
