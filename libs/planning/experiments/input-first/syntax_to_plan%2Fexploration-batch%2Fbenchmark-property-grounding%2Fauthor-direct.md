---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/author-direct"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#author-direct; saved reader SOP capture 3"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Identify the author of The Dispossessed."
@x0 syntax.clause form=imperative verb="Identify" complement=$x1
@x1 syntax.nominal dependent="the" head="author"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal dependent="The" head="Dispossessed"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=author label="The Dispossessed"
```
