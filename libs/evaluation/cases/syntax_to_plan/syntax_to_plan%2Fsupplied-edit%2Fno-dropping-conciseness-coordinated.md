---
id: "syntax_to_plan/supplied-edit/no-dropping-conciseness-coordinated"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/no-dropping-conciseness-coordinated"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite this text in a formal and concise style: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=47 start=49 end=101 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source
@source syntax.nominal head="text" dependent="this"
@in syntax.relation from=$directive to=$style marker="in" attachment=ambiguous
@style syntax.nominal head="style" dependent="a" dependent="formal" dependent="and" dependent="concise"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=17 text="text"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=12 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=3 last=3 start=18 last_start=18 end=20 text="in"
@turn.span.5 turn.lexical_span turn=$turn source=$style field=head occurrence=1 first=8 last=8 start=42 last_start=42 end=47 text="style"
@turn.span.6 turn.lexical_span turn=$turn source=$style field=dependent occurrence=1 first=4 last=4 start=21 last_start=21 end=22 text="a"
@turn.span.7 turn.lexical_span turn=$turn source=$style field=dependent occurrence=2 first=5 last=5 start=23 last_start=23 end=29 text="formal"
@turn.span.8 turn.lexical_span turn=$turn source=$style field=dependent occurrence=3 first=6 last=6 start=30 last_start=30 end=33 text="and"
@turn.span.9 turn.lexical_span turn=$turn source=$style field=dependent occurrence=4 first=7 last=7 start=34 last_start=34 end=41 text="concise"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
