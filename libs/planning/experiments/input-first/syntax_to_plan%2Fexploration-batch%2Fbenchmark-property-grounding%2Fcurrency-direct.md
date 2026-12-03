---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/currency-direct"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#currency-direct; saved reader SOP capture 2"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Provide the currency of Laos."
@x0 syntax.clause form=imperative verb="Provide" complement=$x1
@x1 syntax.nominal dependent="the" head="currency"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="Laos"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=currency label="Laos"
```
