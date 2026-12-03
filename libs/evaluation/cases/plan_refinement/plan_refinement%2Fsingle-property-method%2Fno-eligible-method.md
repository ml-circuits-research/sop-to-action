---
id: "plan_refinement/single-property-method/no-eligible-method"
stage: "plan_refinement"
family: "single-property-method"
origin: "eval/stages/property-cases.mjs#plan_refinement/single-property-method/no-eligible-method"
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
@goal plan.goal source=$clause property_source=$of relation=inventor label="Gauge"
```

## Result

### Variant 1

```sop
# empty
```
