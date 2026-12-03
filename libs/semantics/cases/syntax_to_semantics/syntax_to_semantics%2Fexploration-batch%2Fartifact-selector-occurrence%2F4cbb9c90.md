---
id: "syntax_to_semantics/exploration-batch/artifact-selector-occurrence/4cbb9c90"
stage: "syntax_to_semantics"
family: "artifact-selector-occurrence"
origin: "eval/stages/action-application-cases.mjs#syntax_to_semantics/action-application/extra-syntax-stays-pending-after-byte-layout; intervention removes turn.lexical_span with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@act syntax.clause form=imperative verb="Count" complement=$object
@object syntax.nominal head="ab"
@edge syntax.relation marker="in" from=$act to=$target
@target syntax.nominal head="abab"
@turn.input turn.input text="Count \"ab\" in \"abab\"."
@other syntax.clause form=imperative verb="Translate"
```

## Checks

### Forbidden

```sop
@unlicensed sem.artifact_reference
```
