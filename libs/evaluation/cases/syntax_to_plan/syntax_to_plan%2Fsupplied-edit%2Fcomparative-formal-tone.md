---
id: "syntax_to_plan/supplied-edit/comparative-formal-tone"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/comparative-formal-tone"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite this text in a more formal tone: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=39 start=41 end=93 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source
@source syntax.nominal head="text" dependent="this"
@in syntax.relation from=$directive to=$style marker="in" attachment=ambiguous
@style syntax.nominal head="tone" dependent="a" dependent="more" dependent="formal"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=17 text="text"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=12 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=3 last=3 start=18 last_start=18 end=20 text="in"
@turn.span.5 turn.lexical_span turn=$turn source=$style field=head occurrence=1 first=7 last=7 start=35 last_start=35 end=39 text="tone"
@turn.span.6 turn.lexical_span turn=$turn source=$style field=dependent occurrence=1 first=4 last=4 start=21 last_start=21 end=22 text="a"
@turn.span.7 turn.lexical_span turn=$turn source=$style field=dependent occurrence=2 first=5 last=5 start=23 last_start=23 end=27 text="more"
@turn.span.8 turn.lexical_span turn=$turn source=$style field=dependent occurrence=3 first=6 last=6 start=28 last_start=28 end=34 text="formal"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=formal_register
```
