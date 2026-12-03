---
id: "syntax_to_plan/reshape-planning/additional-action-prevents-partial-execution"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/additional-action-prevents-partial-execution"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report as two bullet points, keep the original wording, and simplify it: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=85 start=87 end=129 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@keep syntax.clause form=imperative verb="keep" complement=$words
@words syntax.nominal head="wording" dependent="the" dependent="original"
@simplify syntax.clause form=imperative verb="simplify" complement=$it
@it syntax.nominal head="it"
@group syntax.coordination conjunction="and" conjunct=$clause conjunct=$keep conjunct=$simplify
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="reformat" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=23 text="as"
@turn.span.5 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=6 last=6 start=35 last_start=35 end=41 text="points"
@turn.span.6 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=4 last=4 start=24 last_start=24 end=27 text="two"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=dependent occurrence=2 first=5 last=5 start=28 last_start=28 end=34 text="bullet"
@turn.span.8 turn.lexical_span turn=$turn source=$keep field=verb occurrence=1 first=7 last=7 start=43 last_start=43 end=47 text="keep"
@turn.span.9 turn.lexical_span turn=$turn source=$words field=head occurrence=1 first=10 last=10 start=61 last_start=61 end=68 text="wording"
@turn.span.10 turn.lexical_span turn=$turn source=$words field=dependent occurrence=1 first=8 last=8 start=48 last_start=48 end=51 text="the"
@turn.span.11 turn.lexical_span turn=$turn source=$words field=dependent occurrence=2 first=9 last=9 start=52 last_start=52 end=60 text="original"
@turn.span.12 turn.lexical_span turn=$turn source=$simplify field=verb occurrence=1 first=12 last=12 start=74 last_start=74 end=82 text="simplify"
@turn.span.13 turn.lexical_span turn=$turn source=$it field=head occurrence=1 first=13 last=13 start=83 last_start=83 end=85 text="it"
@turn.span.14 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=11 last=11 start=70 last_start=70 end=73 text="and"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="reformat" verb_span=$turn.span.1 pending_coordination=$group form=imperative
```

## Result

### Variant 1

```sop
# empty
```
