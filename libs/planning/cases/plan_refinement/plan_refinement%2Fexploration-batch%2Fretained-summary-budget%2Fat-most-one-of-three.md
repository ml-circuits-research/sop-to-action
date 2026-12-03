---
id: "plan_refinement/exploration-batch/retained-summary-budget/at-most-one-of-three"
stage: "plan_refinement"
family: "retained-summary-budget"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn turn.input text="Summarize the passage.\n\nThe clinic is open Friday. Bring a photo ID. Use the south entrance."
@passage turn.passage turn=$turn boundary="paragraph" directive_end=22 start=24 end=92 text="The clinic is open Friday. Bring a photo ID. Use the south entrance."
@goal plan.extract_goal source=$clause passage=$passage mode=max limit=1
```

## Checks

### Required

```sop
@bound plan.extract_step goal=$goal passage=$passage mode=max limit=1
```
