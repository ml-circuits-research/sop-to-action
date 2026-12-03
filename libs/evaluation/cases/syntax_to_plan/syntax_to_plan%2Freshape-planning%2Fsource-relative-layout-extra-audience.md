---
id: "syntax_to_plan/reshape-planning/source-relative-layout-extra-audience"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/source-relative-layout-extra-audience"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat the sentences that follow as two bullet points, keeping every word unchanged for apprentices: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=101 start=103 end=145 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="sentences" dependent="the"
@relative_edge syntax.relation from=$object to=$relative marker="that"
@relative syntax.clause form=declarative verb="follow"
@layout syntax.relation from=$relative to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@preserve_edge syntax.relation from=$relative to=$preserve
@preserve syntax.clause form=nonfinite verb="keeping" modifier="unchanged" complement=$words
@words syntax.nominal head="word" dependent="every"
@for syntax.relation from=$preserve to=$audience marker="for"
@audience syntax.nominal head="apprentices"
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="reformat" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=22 text="sentences"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=12 text="the"
@turn.span.4 turn.lexical_span turn=$turn source=$relative_edge field=marker occurrence=1 first=3 last=3 start=23 last_start=23 end=27 text="that"
@turn.span.5 turn.lexical_span turn=$turn source=$relative field=verb occurrence=1 first=4 last=4 start=28 last_start=28 end=34 text="follow"
@turn.span.6 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=5 last=5 start=35 last_start=35 end=37 text="as"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=8 last=8 start=49 last_start=49 end=55 text="points"
@turn.span.8 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=6 last=6 start=38 last_start=38 end=41 text="two"
@turn.span.9 turn.lexical_span turn=$turn source=$format field=dependent occurrence=2 first=7 last=7 start=42 last_start=42 end=48 text="bullet"
@turn.span.10 turn.lexical_span turn=$turn source=$preserve field=verb occurrence=1 first=9 last=9 start=57 last_start=57 end=64 text="keeping"
@turn.span.11 turn.lexical_span turn=$turn source=$preserve field=modifier occurrence=1 first=12 last=12 start=76 last_start=76 end=85 text="unchanged"
@turn.span.12 turn.lexical_span turn=$turn source=$words field=head occurrence=1 first=11 last=11 start=71 last_start=71 end=75 text="word"
@turn.span.13 turn.lexical_span turn=$turn source=$words field=dependent occurrence=1 first=10 last=10 start=65 last_start=65 end=70 text="every"
@turn.span.14 turn.lexical_span turn=$turn source=$for field=marker occurrence=1 first=13 last=13 start=86 last_start=86 end=89 text="for"
@turn.span.15 turn.lexical_span turn=$turn source=$audience field=head occurrence=1 first=14 last=14 start=90 last_start=90 end=101 text="apprentices"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="reformat" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
