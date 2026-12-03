---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/country-dative"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#country-dative; saved reader SOP capture 5"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Tell me the country of Mount Etna."
@x0 syntax.clause form=imperative verb="Tell" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="the" head="country"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal dependent="Mount" head="Etna"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=country label="Mount Etna"
```
