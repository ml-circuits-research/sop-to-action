---
id: "syntax_to_semantics/exploration-batch/artifact-selector-occurrence/a089a393"
stage: "syntax_to_semantics"
family: "artifact-selector-occurrence"
origin: "eval/stages/answer-obligation-cases.mjs#syntax_to_semantics/answer-obligation/leading-command-cannot-split-empty-content; intervention removes turn.lexical_span with its dependent input closure"
withoutDefaults: ["nominal.phrase.policy"]
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Answer in one sentence: What is mycelium?"
@answer syntax.clause form=imperative verb="Answer"
@relation syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="sentence" dependent="one"
@what syntax.nominal head="What"
@question syntax.clause form=interrogative verb="is" complement=$what subject=$referent
@referent syntax.nominal head="mycelium"
```

## Checks

### Forbidden

```sop
@unlicensed sem.artifact_reference
```
