---
id: "syntax_to_plan/exploration-batch/reshape-passage/39b19453"
stage: "syntax_to_plan"
family: "reshape-passage"
origin: "eval/stages/concision-cases.mjs#syntax_to_plan/concision/aligned-comparative; intervention removes turn.passage with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Polish this more concise: In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@directive syntax.clause form=imperative verb="Polish" complement=$target modifier="concise"
@target syntax.nominal head="more" dependent="this"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="polish" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Polish"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=3 last=3 start=17 last_start=17 end=24 text="concise"
@turn.span.3 turn.lexical_span turn=$turn source=$target field=head occurrence=1 first=2 last=2 start=12 last_start=12 end=16 text="more"
@turn.span.4 turn.lexical_span turn=$turn source=$target field=dependent occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="this"
```

## Checks

### Forbidden

```sop
@unlicensed plan.reshape_goal
```
