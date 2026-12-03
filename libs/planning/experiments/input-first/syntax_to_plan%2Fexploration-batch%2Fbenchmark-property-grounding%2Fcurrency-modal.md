---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/currency-modal"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#currency-modal; saved reader SOP capture 12"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Could you tell us the currency of Algeria?"
@x0 syntax.clause form=interrogative auxiliary="Could" verb="tell" subject=$x1 complement=$x2 complement=$x3
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="us"
@x3 syntax.nominal dependent="the" head="currency"
@x4 syntax.relation marker="of" from=$x3 to=$x5
@x5 syntax.nominal head="Algeria"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=currency label="Algeria"
```
