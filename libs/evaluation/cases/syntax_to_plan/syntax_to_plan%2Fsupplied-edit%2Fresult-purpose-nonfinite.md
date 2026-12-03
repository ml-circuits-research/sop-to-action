---
id: "syntax_to_plan/supplied-edit/result-purpose-nonfinite"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/result-purpose-nonfinite"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Please edit this letter to be more professional: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=47 start=49 end=101 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="edit" complement=$source discourse="Please"
@source syntax.nominal head="letter" dependent="this"
@to syntax.relation from=$directive to=$effect marker="to"
@effect syntax.clause form=nonfinite verb="be" modifier="more" modifier="professional"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="edit" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="edit"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=discourse occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Please"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=3 last=3 start=17 last_start=17 end=23 text="letter"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=2 last=2 start=12 last_start=12 end=16 text="this"
@turn.span.5 turn.lexical_span turn=$turn source=$to field=marker occurrence=1 first=4 last=4 start=24 last_start=24 end=26 text="to"
@turn.span.6 turn.lexical_span turn=$turn source=$effect field=verb occurrence=1 first=5 last=5 start=27 last_start=27 end=29 text="be"
@turn.span.7 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=1 first=6 last=6 start=30 last_start=30 end=34 text="more"
@turn.span.8 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=2 first=7 last=7 start=35 last_start=35 end=47 text="professional"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="edit" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
