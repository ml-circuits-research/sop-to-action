---
id: "syntax_to_plan/supplied-nominal/report-with-owned-sentence-budget"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/report-with-owned-sentence-budget"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Summarize this report in one sentence: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=37 start=39 end=88 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Summarize" complement=$object
@object syntax.nominal head="report" dependent="this"
@count syntax.nominal head="sentence" dependent="one"
@in syntax.relation from=$clause to=$count marker="in"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=15 last_start=15 end=21 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=14 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$count field=head occurrence=1 first=5 last=5 start=29 last_start=29 end=37 text="sentence"
@turn.span.5 turn.lexical_span turn=$turn source=$count field=dependent occurrence=1 first=4 last=4 start=25 last_start=25 end=28 text="one"
@turn.span.6 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=3 last=3 start=22 last_start=22 end=24 text="in"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=1
```
