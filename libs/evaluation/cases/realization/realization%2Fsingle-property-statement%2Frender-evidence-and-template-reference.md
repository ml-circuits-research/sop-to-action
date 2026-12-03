---
id: "realization/single-property-statement/render-evidence-and-template-reference"
stage: "realization"
family: "single-property-statement"
origin: "eval/stages/property-cases.mjs#realization/single-property-statement/render-evidence-and-template-reference"
inputOrder: ["q","property","entity","clause","of","goal","laboratory","step","edge","result","statement","template.property_statement","render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.property_statement cnl.template scope=property_statement status=found pattern="The {attribute} of {entity} is {value}."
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
@statement cnl.property_statement result=$result attribute="inventor" entity="Gauge" value="Alice"
@render cnl.render input=$statement input=$template.property_statement
```

## Result

### Variant 1

```sop
@reply chat.reply text="The inventor of Gauge is Alice." result=found source=$statement template=$template.property_statement
```
