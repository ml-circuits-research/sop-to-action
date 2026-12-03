---
id: "syntax_to_plan/supplied-nominal-operation/substitute-unit-policy-in-same-descriptor-frame"
stage: "syntax_to_plan"
family: "supplied-nominal-operation"
origin: "eval/stages/supplied-nominal-operation-cases.mjs#syntax_to_plan/supplied-nominal-operation/substitute-unit-policy-in-same-descriptor-frame"
withoutDefaults: ["supplied.operation.described_bullet_list"]
inputOrder: ["turn","passage","clause","recipient","artifact","object","of","nlu.envelope.nominal_operation","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","turn.span.10","witness","supplied.operation.entries"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied.operation.entries ground.supplied_operation_policy artifact="list" operation=bullet_list unit="entry" descriptor="bullet" separate=true
```

## Request

```sop
@turn turn.input text="Give me a two-entry bullet list of this report: The gates opened after the rain. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=46 start=48 end=104 text="The gates opened after the rain. Three visitors entered."
@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact
@recipient syntax.nominal head="me"
@artifact syntax.nominal head="list" dependent="a" dependent="two" dependent="entry" dependent="bullet"
@object syntax.nominal head="report" dependent="this"
@of syntax.relation marker="of" from=$artifact to=$object
@nlu.envelope.nominal_operation nlu.source_envelope purpose=nominal_operation directive_role=affirmative_operation verb="give" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Give"
@turn.span.2 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="me"
@turn.span.3 turn.lexical_span turn=$turn source=$artifact field=head occurrence=1 first=6 last=6 start=27 last_start=27 end=31 text="list"
@turn.span.4 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=9 text="a"
@turn.span.5 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=2 first=3 last=3 start=10 last_start=10 end=13 text="two"
@turn.span.6 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=3 first=4 last=4 start=14 last_start=14 end=19 text="entry"
@turn.span.7 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=4 first=5 last=5 start=20 last_start=20 end=26 text="bullet"
@turn.span.8 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=9 last=9 start=40 last_start=40 end=46 text="report"
@turn.span.9 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=8 last=8 start=35 last_start=35 end=39 text="this"
@turn.span.10 turn.lexical_span turn=$turn source=$of field=marker occurrence=1 first=7 last=7 start=32 last_start=32 end=34 text="of"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.nominal_operation clause=$clause verb="give" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2
```
