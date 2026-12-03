---
id: "syntax_to_plan/supplied-edit/unresolved-packed-style-adjunct"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/unresolved-packed-style-adjunct"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Revise in more professional tone: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=32 start=34 end=86 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Revise" complement=$style modifier="in"
@style syntax.nominal head="tone" dependent="more" dependent="professional"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="revise" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Revise"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=1 last=1 start=7 last_start=7 end=9 text="in"
@turn.span.3 turn.lexical_span turn=$turn source=$style field=head occurrence=1 first=4 last=4 start=28 last_start=28 end=32 text="tone"
@turn.span.4 turn.lexical_span turn=$turn source=$style field=dependent occurrence=1 first=2 last=2 start=10 last_start=10 end=14 text="more"
@turn.span.5 turn.lexical_span turn=$turn source=$style field=dependent occurrence=2 first=3 last=3 start=15 last_start=15 end=27 text="professional"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="revise" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
