---
id: "syntax_to_plan/supplied-edit/externally-qualified-note-is-not-licensed"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/externally-qualified-note-is-not-licensed"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite the note from yesterday professionally: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=46 start=48 end=100 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source modifier="professionally"
@source syntax.nominal head="note" dependent="the"
@from syntax.relation from=$source to=$time marker="from"
@time syntax.nominal head="yesterday"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=5 last=5 start=32 last_start=32 end=46 text="professionally"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=12 last_start=12 end=16 text="note"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=11 text="the"
@turn.span.5 turn.lexical_span turn=$turn source=$from field=marker occurrence=1 first=3 last=3 start=17 last_start=17 end=21 text="from"
@turn.span.6 turn.lexical_span turn=$turn source=$time field=head occurrence=1 first=4 last=4 start=22 last_start=22 end=31 text="yesterday"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
