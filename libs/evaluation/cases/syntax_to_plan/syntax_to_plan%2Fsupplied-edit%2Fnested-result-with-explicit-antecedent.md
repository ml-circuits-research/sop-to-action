---
id: "syntax_to_plan/supplied-edit/nested-result-with-explicit-antecedent"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/nested-result-with-explicit-antecedent"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite this to make it sound more professional: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=47 start=49 end=101 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source
@source syntax.nominal head="this"
@to syntax.relation from=$directive to=$make marker="to"
@make syntax.clause form=nonfinite verb="make"
@detail syntax.relation from=$make to=$effect
@effect syntax.clause form=nonfinite verb="sound" subject=$it modifier="more" modifier="professional"
@it syntax.nominal head="it"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=1 last=1 start=8 last_start=8 end=12 text="this"
@turn.span.3 turn.lexical_span turn=$turn source=$to field=marker occurrence=1 first=2 last=2 start=13 last_start=13 end=15 text="to"
@turn.span.4 turn.lexical_span turn=$turn source=$make field=verb occurrence=1 first=3 last=3 start=16 last_start=16 end=20 text="make"
@turn.span.5 turn.lexical_span turn=$turn source=$effect field=verb occurrence=1 first=5 last=5 start=24 last_start=24 end=29 text="sound"
@turn.span.6 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=1 first=6 last=6 start=30 last_start=30 end=34 text="more"
@turn.span.7 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=2 first=7 last=7 start=35 last_start=35 end=47 text="professional"
@turn.span.8 turn.lexical_span turn=$turn source=$it field=head occurrence=1 first=4 last=4 start=21 last_start=21 end=23 text="it"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
