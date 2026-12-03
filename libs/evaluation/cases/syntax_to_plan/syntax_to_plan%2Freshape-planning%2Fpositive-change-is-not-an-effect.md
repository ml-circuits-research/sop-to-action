---
id: "syntax_to_plan/reshape-planning/positive-change-is-not-an-effect"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/positive-change-is-not-an-effect"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report as two bullet points and change any words: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=62 start=64 end=106 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@change syntax.clause form=imperative verb="change" complement=$words
@words syntax.nominal head="words" dependent="any"
@group syntax.coordination conjunction="and" conjunct=$clause conjunct=$change
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="reformat" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=23 text="as"
@turn.span.5 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=6 last=6 start=35 last_start=35 end=41 text="points"
@turn.span.6 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=4 last=4 start=24 last_start=24 end=27 text="two"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=dependent occurrence=2 first=5 last=5 start=28 last_start=28 end=34 text="bullet"
@turn.span.8 turn.lexical_span turn=$turn source=$change field=verb occurrence=1 first=8 last=8 start=46 last_start=46 end=52 text="change"
@turn.span.9 turn.lexical_span turn=$turn source=$words field=head occurrence=1 first=10 last=10 start=57 last_start=57 end=62 text="words"
@turn.span.10 turn.lexical_span turn=$turn source=$words field=dependent occurrence=1 first=9 last=9 start=53 last_start=53 end=56 text="any"
@turn.span.11 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=7 last=7 start=42 last_start=42 end=45 text="and"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="reformat" verb_span=$turn.span.1 pending_coordination=$group form=imperative
```

## Result

### Variant 1

```sop
# empty
```
