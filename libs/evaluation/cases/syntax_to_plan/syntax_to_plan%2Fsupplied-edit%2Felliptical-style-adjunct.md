---
id: "syntax_to_plan/supplied-edit/elliptical-style-adjunct"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/elliptical-style-adjunct"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Edit in more formal language: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=28 start=30 end=82 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Edit"
@in syntax.relation from=$directive to=$style marker="in"
@style syntax.nominal head="language" dependent="more" dependent="formal"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="edit" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Edit"
@turn.span.2 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="in"
@turn.span.3 turn.lexical_span turn=$turn source=$style field=head occurrence=1 first=4 last=4 start=20 last_start=20 end=28 text="language"
@turn.span.4 turn.lexical_span turn=$turn source=$style field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=12 text="more"
@turn.span.5 turn.lexical_span turn=$turn source=$style field=dependent occurrence=2 first=3 last=3 start=13 last_start=13 end=19 text="formal"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="edit" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=formal_register
```
