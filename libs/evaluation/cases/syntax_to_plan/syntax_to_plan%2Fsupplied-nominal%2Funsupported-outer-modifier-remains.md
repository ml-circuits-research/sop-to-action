---
id: "syntax_to_plan/supplied-nominal/unsupported-outer-modifier-remains"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/unsupported-outer-modifier-remains"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Briefly summarize the note that follows in a single sentence: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=60 start=62 end=111 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="summarize" complement=$object modifier="Briefly"
@object syntax.nominal head="note" dependent="the"
@relative_edge syntax.relation from=$object to=$relative marker="that"
@relative syntax.clause form=declarative verb="follows"
@limit syntax.relation from=$relative to=$quantity marker="in"
@quantity syntax.nominal head="sentence" dependent="a" dependent="single"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=1 last=1 start=8 last_start=8 end=17 text="summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=modifier occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Briefly"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=3 last=3 start=22 last_start=22 end=26 text="note"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=2 last=2 start=18 last_start=18 end=21 text="the"
@turn.span.5 turn.lexical_span turn=$turn source=$relative_edge field=marker occurrence=1 first=4 last=4 start=27 last_start=27 end=31 text="that"
@turn.span.6 turn.lexical_span turn=$turn source=$relative field=verb occurrence=1 first=5 last=5 start=32 last_start=32 end=39 text="follows"
@turn.span.7 turn.lexical_span turn=$turn source=$limit field=marker occurrence=1 first=6 last=6 start=40 last_start=40 end=42 text="in"
@turn.span.8 turn.lexical_span turn=$turn source=$quantity field=head occurrence=1 first=9 last=9 start=52 last_start=52 end=60 text="sentence"
@turn.span.9 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=1 first=7 last=7 start=43 last_start=43 end=44 text="a"
@turn.span.10 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=2 first=8 last=8 start=45 last_start=45 end=51 text="single"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
