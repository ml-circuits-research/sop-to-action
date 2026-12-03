---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/capital-modal"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-modal; saved reader SOP capture 10"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Would you give me the capital of Uruguay?"
@x0 syntax.clause form=interrogative auxiliary="Would" verb="give" subject=$x1 complement=$x2 complement=$x3
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="me"
@x3 syntax.nominal dependent="the" head="capital"
@x4 syntax.relation marker="of" from=$x3 to=$x5
@x5 syntax.nominal head="Uruguay"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=capital label="Uruguay"
```
