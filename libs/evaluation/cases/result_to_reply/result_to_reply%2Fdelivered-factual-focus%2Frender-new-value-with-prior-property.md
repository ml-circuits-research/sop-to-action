---
id: "result_to_reply/delivered-factual-focus/render-new-value-with-prior-property"
stage: "result_to_reply"
family: "delivered-factual-focus"
origin: "eval/stages/property-cases.mjs#result_to_reply/delivered-factual-focus/render-new-value-with-prior-property"
inputOrder: ["previous","clause","goal","laboratory","step","edge","result"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@previous session.focus turn=1 kind=property relation=inventor attribute="inventor" entity="Meter"
```

## Request

```sop
@clause syntax.clause form=fragment
@goal plan.goal source=$clause context=$previous property_source=$previous label="Gauge" relation=inventor
@laboratory plan.method operation=graph_lookup relation=inventor predicate="urn:test:inventor" subject_namespace="urn:instrument:" limit=3
@step plan.step goal=$goal method=$laboratory operation=graph_lookup label="Gauge" relation=inventor limit=3 predicate="urn:test:inventor" subject_namespace="urn:instrument:"
@edge kb.edge subject="urn:instrument:42" predicate="urn:test:inventor" object="urn:person:7" source=fixture source_id="catalog:42"
@result tool.result step=$step label="Gauge" relation=inventor status=found term="urn:person:7" value="Alice" evidence=$edge
```

## Result

### Variant 1

```sop
@statement cnl.property_statement result=$result attribute="inventor" entity="Gauge" value="Alice"
@render cnl.render input=$statement input=$template.property_statement
```
