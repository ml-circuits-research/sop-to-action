---
id: "syntax_to_plan/supplied-nominal/postposed-selector-with-owned-budget"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/postposed-selector-with-owned-budget"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Summarize the report below in one sentence: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=42 start=44 end=93 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Summarize" complement=$object modifier="below"
@object syntax.nominal head="report" dependent="the"
@quantity syntax.nominal head="sentence" dependent="one"
@limit syntax.relation from=$clause to=$quantity marker="in"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=modifier occurrence=1 first=3 last=3 start=21 last_start=21 end=26 text="below"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=13 text="the"
@turn.span.5 turn.lexical_span turn=$turn source=$quantity field=head occurrence=1 first=6 last=6 start=34 last_start=34 end=42 text="sentence"
@turn.span.6 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=1 first=5 last=5 start=30 last_start=30 end=33 text="one"
@turn.span.7 turn.lexical_span turn=$turn source=$limit field=marker occurrence=1 first=4 last=4 start=27 last_start=27 end=29 text="in"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=1
```
