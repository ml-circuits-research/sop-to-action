---
id: "syntax_to_plan/supplied-edit/edit-to-expand"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/edit-to-expand"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Edit this text to expand the contractions: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=41 start=43 end=95 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Edit" complement=$source
@source syntax.nominal head="text" dependent="this"
@to syntax.relation from=$directive to=$action marker="to"
@action syntax.clause form=nonfinite verb="expand" complement=$contractions
@contractions syntax.nominal head="contractions" dependent="the"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="edit" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Edit"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=10 last_start=10 end=14 text="text"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=5 last_start=5 end=9 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$to field=marker occurrence=1 first=3 last=3 start=15 last_start=15 end=17 text="to"
@turn.span.5 turn.lexical_span turn=$turn source=$action field=verb occurrence=1 first=4 last=4 start=18 last_start=18 end=24 text="expand"
@turn.span.6 turn.lexical_span turn=$turn source=$contractions field=head occurrence=1 first=6 last=6 start=29 last_start=29 end=41 text="contractions"
@turn.span.7 turn.lexical_span turn=$turn source=$contractions field=dependent occurrence=1 first=5 last=5 start=25 last_start=25 end=28 text="the"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="edit" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions
```
