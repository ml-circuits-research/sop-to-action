---
id: "syntax_to_plan/supplied-nominal/recognized-sibling-is-not-the-owned-source"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/recognized-sibling-is-not-the-owned-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Summarize the second report and this article: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=44 start=46 end=95 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Summarize" complement=$object
@object syntax.nominal head="report" dependent="the" dependent="second"
@sibling syntax.nominal head="article" dependent="this"
@and syntax.relation from=$object to=$sibling marker="and"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=3 last=3 start=21 last_start=21 end=27 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=13 text="the"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=dependent occurrence=2 first=2 last=2 start=14 last_start=14 end=20 text="second"
@turn.span.5 turn.lexical_span turn=$turn source=$sibling field=head occurrence=1 first=6 last=6 start=37 last_start=37 end=44 text="article"
@turn.span.6 turn.lexical_span turn=$turn source=$sibling field=dependent occurrence=1 first=5 last=5 start=32 last_start=32 end=36 text="this"
@turn.span.7 turn.lexical_span turn=$turn source=$and field=marker occurrence=1 first=4 last=4 start=28 last_start=28 end=31 text="and"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
