---
id: "result_to_reply/delivered-factual-focus/property-and-producing-turn"
stage: "result_to_reply"
family: "delivered-factual-focus"
origin: "eval/stages/property-cases.mjs#result_to_reply/delivered-factual-focus/property-and-producing-turn"
inputOrder: ["q","property","entity","clause","of","goal","laboratory","step","edge","result","clock"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@clock turn.context number=4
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
@step plan.step goal=$goal method=$laboratory operation=graph_lookup label="Gauge" relation=inventor limit=3 predicate="urn:test:inventor" subject_namespace="urn:instrument:"
@edge kb.edge subject="urn:instrument:42" predicate="urn:test:inventor" object="urn:person:7" source=fixture source_id="catalog:42"
@result tool.result step=$step label="Gauge" relation=inventor status=found term="urn:person:7" value="Alice" evidence=$edge
```

## Result

### Variant 1

```sop
@statement cnl.property_statement result=$result attribute="inventor" entity="Gauge" value="Alice"
@render cnl.render input=$statement input=$template.property_statement
@focus session.focus kind=property relation=inventor entity="Gauge" attribute="inventor" turn=4 result_id="result"
```
