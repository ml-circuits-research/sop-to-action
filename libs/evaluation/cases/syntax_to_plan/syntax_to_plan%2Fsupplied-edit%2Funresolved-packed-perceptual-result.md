---
id: "syntax_to_plan/supplied-edit/unresolved-packed-perceptual-result"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/unresolved-packed-perceptual-result"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Make this sound more formal: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=27 start=29 end=81 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Make" complement=$source modifier="more" modifier="formal"
@source syntax.nominal head="sound" dependent="this"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="make" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Make"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=3 last=3 start=16 last_start=16 end=20 text="more"
@turn.span.3 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=2 first=4 last=4 start=21 last_start=21 end=27 text="formal"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=10 last_start=10 end=15 text="sound"
@turn.span.5 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=5 last_start=5 end=9 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="make" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
