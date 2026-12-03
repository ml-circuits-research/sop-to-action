---
id: "syntax_to_plan/supplied-nominal-operation/extra-preservation-word-remains-unconsumed"
stage: "syntax_to_plan"
family: "supplied-nominal-operation"
origin: "eval/stages/supplied-nominal-operation-cases.mjs#syntax_to_plan/supplied-nominal-operation/extra-preservation-word-remains-unconsumed"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give me a bullet list of exactly two points from this report with only the wording unchanged: The gates opened after the rain. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=92 start=94 end=150 text="The gates opened after the rain. Three visitors entered."
@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact modifier="unchanged"
@recipient syntax.nominal head="me"
@artifact syntax.nominal head="list" dependent="a" dependent="bullet"
@object syntax.nominal head="report" dependent="this"
@amount syntax.nominal head="points" dependent="exactly" dependent="two"
@amount_link syntax.relation marker="of" from=$artifact to=$amount
@from syntax.relation marker="from" from=$amount to=$object
@with syntax.relation marker="with" from=$clause to=$wording attachment=ambiguous
@wording syntax.nominal head="wording" dependent="only" dependent="the"
@nlu.envelope.nominal_operation nlu.source_envelope purpose=nominal_operation directive_role=affirmative_operation verb="give" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Give"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=modifier occurrence=1 first=16 last=16 start=83 last_start=83 end=92 text="unchanged"
@turn.span.3 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="me"
@turn.span.4 turn.lexical_span turn=$turn source=$artifact field=head occurrence=1 first=4 last=4 start=17 last_start=17 end=21 text="list"
@turn.span.5 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=9 text="a"
@turn.span.6 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=2 first=3 last=3 start=10 last_start=10 end=16 text="bullet"
@turn.span.7 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=11 last=11 start=54 last_start=54 end=60 text="report"
@turn.span.8 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=10 last=10 start=49 last_start=49 end=53 text="this"
@turn.span.9 turn.lexical_span turn=$turn source=$amount field=head occurrence=1 first=8 last=8 start=37 last_start=37 end=43 text="points"
@turn.span.10 turn.lexical_span turn=$turn source=$amount field=dependent occurrence=1 first=6 last=6 start=25 last_start=25 end=32 text="exactly"
@turn.span.11 turn.lexical_span turn=$turn source=$amount field=dependent occurrence=2 first=7 last=7 start=33 last_start=33 end=36 text="two"
@turn.span.12 turn.lexical_span turn=$turn source=$amount_link field=marker occurrence=1 first=5 last=5 start=22 last_start=22 end=24 text="of"
@turn.span.13 turn.lexical_span turn=$turn source=$from field=marker occurrence=1 first=9 last=9 start=44 last_start=44 end=48 text="from"
@turn.span.14 turn.lexical_span turn=$turn source=$with field=marker occurrence=1 first=12 last=12 start=61 last_start=61 end=65 text="with"
@turn.span.15 turn.lexical_span turn=$turn source=$wording field=head occurrence=1 first=15 last=15 start=75 last_start=75 end=82 text="wording"
@turn.span.16 turn.lexical_span turn=$turn source=$wording field=dependent occurrence=1 first=13 last=13 start=66 last_start=66 end=70 text="only"
@turn.span.17 turn.lexical_span turn=$turn source=$wording field=dependent occurrence=2 first=14 last=14 start=71 last_start=71 end=74 text="the"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.nominal_operation clause=$clause verb="give" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
