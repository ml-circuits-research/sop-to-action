---
id: "syntax_to_plan/supplied-nominal/relative-predicate-extra-relation"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/relative-predicate-extra-relation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Summarize the note shown below by Mira in a single sentence: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=59 start=61 end=110 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Summarize" complement=$object
@object syntax.nominal head="note" dependent="the"
@relative_edge syntax.relation from=$object to=$relative
@relative syntax.clause form=nonfinite verb="shown" modifier="below"
@by syntax.relation from=$relative to=$author marker="by"
@author syntax.nominal head="Mira"
@limit syntax.relation from=$relative to=$quantity marker="in"
@quantity syntax.nominal head="sentence" dependent="a" dependent="single"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=18 text="note"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=13 text="the"
@turn.span.4 turn.lexical_span turn=$turn source=$relative field=verb occurrence=1 first=3 last=3 start=19 last_start=19 end=24 text="shown"
@turn.span.5 turn.lexical_span turn=$turn source=$relative field=modifier occurrence=1 first=4 last=4 start=25 last_start=25 end=30 text="below"
@turn.span.6 turn.lexical_span turn=$turn source=$by field=marker occurrence=1 first=5 last=5 start=31 last_start=31 end=33 text="by"
@turn.span.7 turn.lexical_span turn=$turn source=$author field=head occurrence=1 first=6 last=6 start=34 last_start=34 end=38 text="Mira"
@turn.span.8 turn.lexical_span turn=$turn source=$limit field=marker occurrence=1 first=7 last=7 start=39 last_start=39 end=41 text="in"
@turn.span.9 turn.lexical_span turn=$turn source=$quantity field=head occurrence=1 first=10 last=10 start=51 last_start=51 end=59 text="sentence"
@turn.span.10 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=1 first=8 last=8 start=42 last_start=42 end=43 text="a"
@turn.span.11 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=2 first=9 last=9 start=44 last_start=44 end=50 text="single"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
