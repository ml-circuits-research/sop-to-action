---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/capital-dative"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-dative; saved reader SOP capture 6"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give me the capital of Senegal."
@x0 syntax.clause form=imperative verb="Give" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="the" head="capital"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="Senegal"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=capital label="Senegal"
```
