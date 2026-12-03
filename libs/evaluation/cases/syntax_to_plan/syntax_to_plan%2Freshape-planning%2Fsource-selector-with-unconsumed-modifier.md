---
id: "syntax_to_plan/reshape-planning/source-selector-with-unconsumed-modifier"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/source-selector-with-unconsumed-modifier"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat the report below briefly as two bullet points: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=54 start=56 end=98 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object modifier="below" modifier="briefly"
@object syntax.nominal head="report" dependent="the"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="reformat" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=modifier occurrence=1 first=3 last=3 start=20 last_start=20 end=25 text="below"
@turn.span.3 turn.lexical_span turn=$turn source=$clause field=modifier occurrence=2 first=4 last=4 start=26 last_start=26 end=33 text="briefly"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=19 text="report"
@turn.span.5 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=12 text="the"
@turn.span.6 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=5 last=5 start=34 last_start=34 end=36 text="as"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=8 last=8 start=48 last_start=48 end=54 text="points"
@turn.span.8 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=6 last=6 start=37 last_start=37 end=40 text="two"
@turn.span.9 turn.lexical_span turn=$turn source=$format field=dependent occurrence=2 first=7 last=7 start=41 last_start=41 end=47 text="bullet"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="reformat" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
