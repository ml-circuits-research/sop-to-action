---
id: "syntax_to_plan/reshape-planning/without-owner-must-also-resolve"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/without-owner-must-also-resolve"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report as two bullet points without changing the wording of the memo: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=82 start=84 end=126 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@without syntax.relation from=$clause to=$preserve marker="without"
@preserve syntax.clause form=nonfinite verb="changing" complement=$words
@words syntax.nominal head="wording" dependent="the"
@owner_edge syntax.relation from=$words to=$owner marker="of"
@owner syntax.nominal dependent="the" head="memo"
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="reformat" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=23 text="as"
@turn.span.5 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=6 last=6 start=35 last_start=35 end=41 text="points"
@turn.span.6 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=4 last=4 start=24 last_start=24 end=27 text="two"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=dependent occurrence=2 first=5 last=5 start=28 last_start=28 end=34 text="bullet"
@turn.span.8 turn.lexical_span turn=$turn source=$without field=marker occurrence=1 first=7 last=7 start=42 last_start=42 end=49 text="without"
@turn.span.9 turn.lexical_span turn=$turn source=$preserve field=verb occurrence=1 first=8 last=8 start=50 last_start=50 end=58 text="changing"
@turn.span.10 turn.lexical_span turn=$turn source=$words field=head occurrence=1 first=10 last=10 start=63 last_start=63 end=70 text="wording"
@turn.span.11 turn.lexical_span turn=$turn source=$words field=dependent occurrence=1 first=9 last=9 start=59 last_start=59 end=62 text="the"
@turn.span.12 turn.lexical_span turn=$turn source=$owner_edge field=marker occurrence=1 first=11 last=11 start=71 last_start=71 end=73 text="of"
@turn.span.13 turn.lexical_span turn=$turn source=$owner field=dependent occurrence=1 first=12 last=12 start=74 last_start=74 end=77 text="the"
@turn.span.14 turn.lexical_span turn=$turn source=$owner field=head occurrence=1 first=13 last=13 start=78 last_start=78 end=82 text="memo"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="reformat" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
