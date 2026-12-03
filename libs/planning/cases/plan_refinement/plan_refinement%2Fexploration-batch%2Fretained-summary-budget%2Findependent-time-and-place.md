---
id: "plan_refinement/exploration-batch/retained-summary-budget/independent-time-and-place"
stage: "plan_refinement"
family: "retained-summary-budget"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
variants: [{"name":"Reviewed example 6ef6cee8ebcd","mode":"exact","review":{"decision":"approved","reviewerKind":"model","reviewer":"gpt-6.2-sol","reviewedAt":"2026-12-03T10:28:42.601Z","fixtureDigest":"058a332b2108a9a744dadd352fcfd7c878b00027101e91163bf7a6aed34645db","catalogDigest":"5bce0b8e3eb9cb6d6ea2a039f6f6a9d9296bdc65918c5b493f8bba324f245ef9","candidateDigest":"6ef6cee8ebcd180ec39dd15f7ba9bc423c6ac9c4c89b81959aa0caaa6383995f"}}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn turn.input text="Summarize the passage.\n\nCollection starts at six. Use the north dock. Do not stack glass."
@passage turn.passage turn=$turn boundary="paragraph" directive_end=22 start=24 end=89 text="Collection starts at six. Use the north dock. Do not stack glass."
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=3
```

## Checks

### Required

```sop
@bound plan.extract_step goal=$goal passage=$passage mode=exact limit=3
```

## Result

### Variant 1

```sop
@gr.84e6830394dceead944ef6ef plan.extract_step goal=$goal passage=$passage method=$method.extract mode=exact limit=3
```
