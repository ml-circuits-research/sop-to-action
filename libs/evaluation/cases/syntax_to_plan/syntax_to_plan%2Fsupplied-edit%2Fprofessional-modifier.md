---
id: "syntax_to_plan/supplied-edit/professional-modifier"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/professional-modifier"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Make this text more professional: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=32 start=34 end=86 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Make" complement=$source modifier="more" modifier="professional"
@source syntax.nominal head="text" dependent="this"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="make" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Make"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=3 last=3 start=15 last_start=15 end=19 text="more"
@turn.span.3 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=2 first=4 last=4 start=20 last_start=20 end=32 text="professional"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=10 last_start=10 end=14 text="text"
@turn.span.5 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=5 last_start=5 end=9 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="make" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
