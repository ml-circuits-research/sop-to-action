---
id: "plan_refinement/single-property-method/new-predicate-with-independent-namespace"
stage: "plan_refinement"
family: "single-property-method"
origin: "eval/stages/property-cases.mjs#plan_refinement/single-property-method/new-predicate-with-independent-namespace"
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
@laboratory plan.method operation=graph_lookup relation=inventor predicate="urn:test:inventor" subject_namespace="urn:instrument:" limit=3
```

## Result

### Variant 1

```sop
@selected plan.step goal=$goal method=$laboratory operation=graph_lookup label="Gauge" relation=inventor limit=3 predicate="urn:test:inventor" subject_namespace="urn:instrument:"
```
