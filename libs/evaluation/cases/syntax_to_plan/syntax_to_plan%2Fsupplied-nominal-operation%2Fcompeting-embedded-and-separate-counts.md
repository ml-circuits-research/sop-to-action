---
id: "syntax_to_plan/supplied-nominal-operation/competing-embedded-and-separate-counts"
stage: "syntax_to_plan"
family: "supplied-nominal-operation"
origin: "eval/stages/supplied-nominal-operation-cases.mjs#syntax_to_plan/supplied-nominal-operation/competing-embedded-and-separate-counts"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give me a two-item bullet list of exactly two points from this report: The gates opened after the rain. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=69 start=71 end=127 text="The gates opened after the rain. Three visitors entered."
@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact
@recipient syntax.nominal head="me"
@artifact syntax.nominal head="list" dependent="a" dependent="two" dependent="item" dependent="bullet"
@object syntax.nominal head="report" dependent="this"
@amount syntax.nominal head="points" dependent="exactly" dependent="two"
@amount_link syntax.relation marker="of" from=$artifact to=$amount
@from syntax.relation marker="from" from=$amount to=$object
@nlu.envelope.nominal_operation nlu.source_envelope purpose=nominal_operation directive_role=affirmative_operation verb="give" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Give"
@turn.span.2 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="me"
@turn.span.3 turn.lexical_span turn=$turn source=$artifact field=head occurrence=1 first=6 last=6 start=26 last_start=26 end=30 text="list"
@turn.span.4 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=9 text="a"
@turn.span.5 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=2 first=3 last=3 start=10 last_start=10 end=13 text="two"
@turn.span.6 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=3 first=4 last=4 start=14 last_start=14 end=18 text="item"
@turn.span.7 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=4 first=5 last=5 start=19 last_start=19 end=25 text="bullet"
@turn.span.8 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=13 last=13 start=63 last_start=63 end=69 text="report"
@turn.span.9 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=12 last=12 start=58 last_start=58 end=62 text="this"
@turn.span.10 turn.lexical_span turn=$turn source=$amount field=head occurrence=1 first=10 last=10 start=46 last_start=46 end=52 text="points"
@turn.span.11 turn.lexical_span turn=$turn source=$amount field=dependent occurrence=1 first=8 last=8 start=34 last_start=34 end=41 text="exactly"
@turn.span.12 turn.lexical_span turn=$turn source=$amount field=dependent occurrence=2 first=9 last=9 start=42 last_start=42 end=45 text="two"
@turn.span.13 turn.lexical_span turn=$turn source=$amount_link field=marker occurrence=1 first=7 last=7 start=31 last_start=31 end=33 text="of"
@turn.span.14 turn.lexical_span turn=$turn source=$from field=marker occurrence=1 first=11 last=11 start=53 last_start=53 end=57 text="from"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.nominal_operation clause=$clause verb="give" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
