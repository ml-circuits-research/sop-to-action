---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/author-dative"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#author-dative; saved reader SOP capture 8"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Tell me the author of Kindred."
@x0 syntax.clause form=imperative verb="Tell" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="the" head="author"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="Kindred"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=author label="Kindred"
```
