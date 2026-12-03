---
id: "syntax_to_plan/supplied-nominal-operation/source-topic-may-not-be-dropped"
stage: "syntax_to_plan"
family: "supplied-nominal-operation"
origin: "eval/stages/supplied-nominal-operation-cases.mjs#syntax_to_plan/supplied-nominal-operation/source-topic-may-not-be-dropped"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give me a summary of this report about ports: The gates opened after the rain. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=44 start=46 end=102 text="The gates opened after the rain. Three visitors entered."
@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact
@recipient syntax.nominal head="me"
@artifact syntax.nominal head="summary" dependent="a"
@object syntax.nominal head="report" dependent="this"
@of syntax.relation marker="of" from=$artifact to=$object
@topic syntax.nominal head="ports"
@about syntax.relation marker="about" from=$object to=$topic
@nlu.envelope.nominal_operation nlu.source_envelope purpose=nominal_operation directive_role=affirmative_operation verb="give" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Give"
@turn.span.2 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="me"
@turn.span.3 turn.lexical_span turn=$turn source=$artifact field=head occurrence=1 first=3 last=3 start=10 last_start=10 end=17 text="summary"
@turn.span.4 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=9 text="a"
@turn.span.5 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=6 last=6 start=26 last_start=26 end=32 text="report"
@turn.span.6 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=5 last=5 start=21 last_start=21 end=25 text="this"
@turn.span.7 turn.lexical_span turn=$turn source=$of field=marker occurrence=1 first=4 last=4 start=18 last_start=18 end=20 text="of"
@turn.span.8 turn.lexical_span turn=$turn source=$topic field=head occurrence=1 first=8 last=8 start=39 last_start=39 end=44 text="ports"
@turn.span.9 turn.lexical_span turn=$turn source=$about field=marker occurrence=1 first=7 last=7 start=33 last_start=33 end=38 text="about"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.nominal_operation clause=$clause verb="give" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
