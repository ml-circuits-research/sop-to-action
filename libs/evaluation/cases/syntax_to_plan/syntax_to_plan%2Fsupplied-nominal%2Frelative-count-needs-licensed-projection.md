---
id: "syntax_to_plan/supplied-nominal/relative-count-needs-licensed-projection"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/relative-count-needs-licensed-projection"
withoutDefaults: ["supplied.relative.task_attachments"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Summarize the note that follows in a single sentence: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=52 start=54 end=103 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Summarize" complement=$object
@object syntax.nominal head="note" dependent="the"
@relative_edge syntax.relation from=$object to=$relative marker="that"
@relative syntax.clause form=declarative verb="follows"
@limit syntax.relation from=$relative to=$quantity marker="in"
@quantity syntax.nominal head="sentence" dependent="a" dependent="single"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=18 text="note"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=13 text="the"
@turn.span.4 turn.lexical_span turn=$turn source=$relative_edge field=marker occurrence=1 first=3 last=3 start=19 last_start=19 end=23 text="that"
@turn.span.5 turn.lexical_span turn=$turn source=$relative field=verb occurrence=1 first=4 last=4 start=24 last_start=24 end=31 text="follows"
@turn.span.6 turn.lexical_span turn=$turn source=$limit field=marker occurrence=1 first=5 last=5 start=32 last_start=32 end=34 text="in"
@turn.span.7 turn.lexical_span turn=$turn source=$quantity field=head occurrence=1 first=8 last=8 start=44 last_start=44 end=52 text="sentence"
@turn.span.8 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=1 first=6 last=6 start=35 last_start=35 end=36 text="a"
@turn.span.9 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=2 first=7 last=7 start=37 last_start=37 end=43 text="single"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
