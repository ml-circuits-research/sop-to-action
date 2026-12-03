---
id: "benchmark/estonia-capital/plan_refinement"
stage: "plan_refinement"
family: "benchmark-continuity"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-direct; source case index 1, user turn 1"
scenario: "benchmark/estonia-capital"
step: 2
predecessor: "benchmark/estonia-capital/syntax_to_plan"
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
```

## Result

### Variant 1

```sop
@step plan.step goal=$goal method=$method.graph.capital operation=graph_lookup label="Estonia" relation=capital limit=8 predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/"
```
