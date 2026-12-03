---
id: "syntax_to_plan/supplied-edit/make-email-sound-professional"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/make-email-sound-professional"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Make this email sound more professional: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=39 start=41 end=93 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Make"
@source syntax.nominal head="email" dependent="this"
@link syntax.relation from=$directive to=$action
@action syntax.clause form=nonfinite verb="sound" subject=$source modifier="more" modifier="professional"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="make" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Make"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=10 last_start=10 end=15 text="email"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=5 last_start=5 end=9 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$action field=verb occurrence=1 first=3 last=3 start=16 last_start=16 end=21 text="sound"
@turn.span.5 turn.lexical_span turn=$turn source=$action field=modifier occurrence=1 first=4 last=4 start=22 last_start=22 end=26 text="more"
@turn.span.6 turn.lexical_span turn=$turn source=$action field=modifier occurrence=2 first=5 last=5 start=27 last_start=27 end=39 text="professional"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="make" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
