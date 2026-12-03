---
id: "benchmark/estonia-capital/syntax_to_plan"
stage: "syntax_to_plan"
family: "benchmark-continuity"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-direct; source case index 1, user turn 1"
scenario: "benchmark/estonia-capital"
step: 1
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
```

## Result

### Variant 1

```sop
@goal plan.goal source=$x0 property_source=$x2 label="Estonia" relation=capital
```
