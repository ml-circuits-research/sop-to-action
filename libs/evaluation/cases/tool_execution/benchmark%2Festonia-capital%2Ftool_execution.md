---
id: "benchmark/estonia-capital/tool_execution"
stage: "tool_execution"
family: "benchmark-continuity"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-direct; source case index 1, user turn 1"
scenario: "benchmark/estonia-capital"
step: 4
predecessor: "benchmark/estonia-capital/plan_to_tool"
variants: [{"name":"Authored handoff","mode":"exact"}]
---

## Context

```sop
@edge kb.edge subject="http://www.wikidata.org/entity/Q191" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q1770" source=fixture source_id="fixture:estonia-capital"
@estonia kb.label term="http://www.wikidata.org/entity/Q191" text="Estonia" source=fixture source_id="fixture:estonia"
@tallinn kb.label term="http://www.wikidata.org/entity/Q1770" text="Tallinn" source=fixture source_id="fixture:tallinn"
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
@call tool.graph_lookup input=$step
```

## Result

### Variant 1

```sop
@edge kb.edge subject="http://www.wikidata.org/entity/Q191" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q1770" source=fixture source_id="fixture:estonia-capital"
@result tool.result step=$step status=found label="Estonia" relation=capital evidence=$edge term="http://www.wikidata.org/entity/Q1770" value="Tallinn"
```
