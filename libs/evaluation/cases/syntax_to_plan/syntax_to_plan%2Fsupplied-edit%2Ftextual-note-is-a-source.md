---
id: "syntax_to_plan/supplied-edit/textual-note-is-a-source"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/textual-note-is-a-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite this note professionally: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=32 start=34 end=86 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source modifier="professionally"
@source syntax.nominal head="note" dependent="this"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=3 last=3 start=18 last_start=18 end=32 text="professionally"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=17 text="note"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=12 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
