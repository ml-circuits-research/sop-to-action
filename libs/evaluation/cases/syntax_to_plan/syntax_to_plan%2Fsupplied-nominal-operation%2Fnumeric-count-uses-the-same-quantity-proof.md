---
id: "syntax_to_plan/supplied-nominal-operation/numeric-count-uses-the-same-quantity-proof"
stage: "syntax_to_plan"
family: "supplied-nominal-operation"
origin: "eval/stages/supplied-nominal-operation-cases.mjs#syntax_to_plan/supplied-nominal-operation/numeric-count-uses-the-same-quantity-proof"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give me a bullet list of 2 points from this report: The gates opened after the rain. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=50 start=52 end=108 text="The gates opened after the rain. Three visitors entered."
@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact
@recipient syntax.nominal head="me"
@artifact syntax.nominal head="list" dependent="a" dependent="bullet"
@object syntax.nominal head="report" dependent="this"
@amount syntax.nominal head="points" dependent="2"
@amount_link syntax.relation marker="of" from=$artifact to=$amount
@from syntax.relation marker="from" from=$amount to=$object
@nlu.envelope.nominal_operation nlu.source_envelope purpose=nominal_operation directive_role=affirmative_operation verb="give" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Give"
@turn.span.2 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="me"
@turn.span.3 turn.lexical_span turn=$turn source=$artifact field=head occurrence=1 first=4 last=4 start=17 last_start=17 end=21 text="list"
@turn.span.4 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=9 text="a"
@turn.span.5 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=2 first=3 last=3 start=10 last_start=10 end=16 text="bullet"
@turn.span.6 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=10 last=10 start=44 last_start=44 end=50 text="report"
@turn.span.7 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=9 last=9 start=39 last_start=39 end=43 text="this"
@turn.span.8 turn.lexical_span turn=$turn source=$amount field=head occurrence=1 first=7 last=7 start=27 last_start=27 end=33 text="points"
@turn.span.9 turn.lexical_span turn=$turn source=$amount field=dependent occurrence=1 first=6 last=6 start=25 last_start=25 end=26 text="2"
@turn.span.10 turn.lexical_span turn=$turn source=$amount_link field=marker occurrence=1 first=5 last=5 start=22 last_start=22 end=24 text="of"
@turn.span.11 turn.lexical_span turn=$turn source=$from field=marker occurrence=1 first=8 last=8 start=34 last_start=34 end=38 text="from"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.nominal_operation clause=$clause verb="give" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2
```
