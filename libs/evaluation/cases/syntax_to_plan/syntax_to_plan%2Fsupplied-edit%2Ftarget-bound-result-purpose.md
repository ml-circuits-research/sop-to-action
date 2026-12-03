---
id: "syntax_to_plan/supplied-edit/target-bound-result-purpose"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/target-bound-result-purpose"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Revise this memo to sound formal: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=32 start=34 end=86 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Revise" complement=$source
@source syntax.nominal head="memo" dependent="this"
@to syntax.relation from=$source to=$effect marker="to"
@effect syntax.clause form=nonfinite verb="sound" modifier="formal"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="revise" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Revise"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=12 last_start=12 end=16 text="memo"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$to field=marker occurrence=1 first=3 last=3 start=17 last_start=17 end=19 text="to"
@turn.span.5 turn.lexical_span turn=$turn source=$effect field=verb occurrence=1 first=4 last=4 start=20 last_start=20 end=25 text="sound"
@turn.span.6 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=1 first=5 last=5 start=26 last_start=26 end=32 text="formal"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="revise" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=formal_register
```
