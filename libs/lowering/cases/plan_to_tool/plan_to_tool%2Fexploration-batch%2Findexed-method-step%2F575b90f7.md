---
id: "plan_to_tool/exploration-batch/indexed-method-step/575b90f7"
stage: "plan_to_tool"
family: "indexed-method-step"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-direct; source case index 1, user turn 1; intervention removes plan.step with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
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
```

## Checks

### Forbidden

```sop
@unlicensed tool.lookup
```
