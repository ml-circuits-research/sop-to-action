---
id: "syntax_to_plan/reshape-planning/numbered-layout-with-multiple-paragraphs"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/numbered-layout-with-multiple-paragraphs"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Turn this numbered list into two paragraphs: 1. The gate opened.\r\n2. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=43 start=45 end=92 text="1. The gate opened.\r\n2. Three visitors entered."
@clause syntax.clause form=imperative verb="Turn" complement=$object
@object syntax.nominal head="list" dependent="this" dependent="numbered"
@layout syntax.relation from=$clause to=$format marker="into"
@format syntax.nominal head="paragraphs" dependent="two"
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="turn" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Turn"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=3 last=3 start=19 last_start=19 end=23 text="list"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=5 last_start=5 end=9 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=dependent occurrence=2 first=2 last=2 start=10 last_start=10 end=18 text="numbered"
@turn.span.5 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=4 last=4 start=24 last_start=24 end=28 text="into"
@turn.span.6 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=6 last=6 start=33 last_start=33 end=43 text="paragraphs"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=5 last=5 start=29 last_start=29 end=32 text="two"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="turn" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
