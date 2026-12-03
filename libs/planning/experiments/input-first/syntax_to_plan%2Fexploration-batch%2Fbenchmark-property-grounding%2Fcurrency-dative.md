---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/currency-dative"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#currency-dative; saved reader SOP capture 7"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Tell us the currency of Kenya."
@x0 syntax.clause form=imperative verb="Tell" complement=$x1 complement=$x2
@x1 syntax.nominal head="us"
@x2 syntax.nominal dependent="the" head="currency"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="Kenya"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=currency label="Kenya"
```
