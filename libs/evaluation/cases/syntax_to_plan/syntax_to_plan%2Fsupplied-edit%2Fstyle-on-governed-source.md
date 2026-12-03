---
id: "syntax_to_plan/supplied-edit/style-on-governed-source"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/style-on-governed-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Polish the memo in a professional manner: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=40 start=42 end=94 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Polish" complement=$source
@source syntax.nominal head="memo" dependent="the"
@in syntax.relation from=$source to=$style marker="in"
@style syntax.nominal head="manner" dependent="a" dependent="professional"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="polish" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Polish"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=11 last_start=11 end=15 text="memo"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=7 last_start=7 end=10 text="the"
@turn.span.4 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=3 last=3 start=16 last_start=16 end=18 text="in"
@turn.span.5 turn.lexical_span turn=$turn source=$style field=head occurrence=1 first=6 last=6 start=34 last_start=34 end=40 text="manner"
@turn.span.6 turn.lexical_span turn=$turn source=$style field=dependent occurrence=1 first=4 last=4 start=19 last_start=19 end=20 text="a"
@turn.span.7 turn.lexical_span turn=$turn source=$style field=dependent occurrence=2 first=5 last=5 start=21 last_start=21 end=33 text="professional"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="polish" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
