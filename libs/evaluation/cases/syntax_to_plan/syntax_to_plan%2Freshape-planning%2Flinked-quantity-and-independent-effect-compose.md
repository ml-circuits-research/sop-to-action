---
id: "syntax_to_plan/reshape-planning/linked-quantity-and-independent-effect-compose"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/linked-quantity-and-independent-effect-compose"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Convert this report to a list of two bullet points and keep the original wording: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=80 start=82 end=124 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Convert" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="to"
@format syntax.nominal head="list" dependent="a"
@nested syntax.relation from=$format to=$count marker="of"
@count syntax.nominal head="points" dependent="two" dependent="bullet"
@keep syntax.clause form=imperative verb="keep" complement=$words
@words syntax.nominal head="wording" dependent="the" dependent="original"
@group syntax.coordination conjunction="and" conjunct=$clause conjunct=$keep
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="convert" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Convert"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=19 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=12 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=3 last=3 start=20 last_start=20 end=22 text="to"
@turn.span.5 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=5 last=5 start=25 last_start=25 end=29 text="list"
@turn.span.6 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=4 last=4 start=23 last_start=23 end=24 text="a"
@turn.span.7 turn.lexical_span turn=$turn source=$nested field=marker occurrence=1 first=6 last=6 start=30 last_start=30 end=32 text="of"
@turn.span.8 turn.lexical_span turn=$turn source=$count field=head occurrence=1 first=9 last=9 start=44 last_start=44 end=50 text="points"
@turn.span.9 turn.lexical_span turn=$turn source=$count field=dependent occurrence=1 first=7 last=7 start=33 last_start=33 end=36 text="two"
@turn.span.10 turn.lexical_span turn=$turn source=$count field=dependent occurrence=2 first=8 last=8 start=37 last_start=37 end=43 text="bullet"
@turn.span.11 turn.lexical_span turn=$turn source=$keep field=verb occurrence=1 first=11 last=11 start=55 last_start=55 end=59 text="keep"
@turn.span.12 turn.lexical_span turn=$turn source=$words field=head occurrence=1 first=14 last=14 start=73 last_start=73 end=80 text="wording"
@turn.span.13 turn.lexical_span turn=$turn source=$words field=dependent occurrence=1 first=12 last=12 start=60 last_start=60 end=63 text="the"
@turn.span.14 turn.lexical_span turn=$turn source=$words field=dependent occurrence=2 first=13 last=13 start=64 last_start=64 end=72 text="original"
@turn.span.15 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=10 last=10 start=51 last_start=51 end=54 text="and"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="convert" verb_span=$turn.span.1 pending_coordination=$group form=imperative
```

## Result

### Variant 1

```sop
@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2
```
