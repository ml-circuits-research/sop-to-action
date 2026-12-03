---
id: "syntax_to_plan/reshape-planning/qualified-source"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/qualified-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report about trade as two bullet points: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=53 start=55 end=97 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@topic syntax.nominal head="trade"
@about syntax.relation from=$object to=$topic marker="about"
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="reformat" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=5 last=5 start=33 last_start=33 end=35 text="as"
@turn.span.5 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=8 last=8 start=47 last_start=47 end=53 text="points"
@turn.span.6 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=6 last=6 start=36 last_start=36 end=39 text="two"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=dependent occurrence=2 first=7 last=7 start=40 last_start=40 end=46 text="bullet"
@turn.span.8 turn.lexical_span turn=$turn source=$topic field=head occurrence=1 first=4 last=4 start=27 last_start=27 end=32 text="trade"
@turn.span.9 turn.lexical_span turn=$turn source=$about field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=26 text="about"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="reformat" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
