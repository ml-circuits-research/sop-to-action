---
id: "benchmark/estonia-capital/realization"
stage: "realization"
family: "benchmark-continuity"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-direct; source case index 1, user turn 1"
scenario: "benchmark/estonia-capital"
step: 6
predecessor: "benchmark/estonia-capital/result_to_reply"
variants: [{"name":"Authored handoff","mode":"exact"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Name the capital of Estonia."
@x0 syntax.clause form=imperative verb="Name" complement=$x1
@x1 syntax.nominal dependent="the" head="capital"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="Estonia"
@goal plan.goal source=$x0 property_source=$x2 label="Estonia" relation=capital
@method.graph.capital plan.method operation=graph_lookup relation=capital limit=8 predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/"
@step plan.step goal=$goal method=$method.graph.capital operation=graph_lookup label="Estonia" relation=capital limit=8 predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/"
@edge kb.edge subject="http://www.wikidata.org/entity/Q191" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q1770" source=fixture source_id="fixture:estonia-capital"
@result tool.result step=$step status=found label="Estonia" relation=capital evidence=$edge term="http://www.wikidata.org/entity/Q1770" value="Tallinn"
@statement cnl.property_statement result=$result attribute="capital" entity="Estonia" value="Tallinn"
@message cnl.render input=$statement input=$template.property_statement
@template.property_statement cnl.template status=found scope=property_statement pattern="The {attribute} of {entity} is {value}."
```

## Result

### Variant 1

```sop
@reply chat.reply text="The capital of Estonia is Tallinn." result=found source=$statement template=$template.property_statement
```
