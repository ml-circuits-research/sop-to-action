---
id: "syntax_to_plan/extract-source-and-budget/number"
stage: "syntax_to_plan"
family: "extract-source-and-budget"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/extract-source-and-budget/number"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Summarize this passage in exactly 3 sentences: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=45 start=47 end=96 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Summarize" complement=$object
@object syntax.nominal head="passage" dependent="this"
@quantity syntax.nominal head="sentences" dependent="exactly" dependent="3"
@constraint syntax.relation from=$clause to=$quantity marker="in"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=15 last_start=15 end=22 text="passage"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=14 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$quantity field=head occurrence=1 first=6 last=6 start=36 last_start=36 end=45 text="sentences"
@turn.span.5 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=1 first=4 last=4 start=26 last_start=26 end=33 text="exactly"
@turn.span.6 turn.lexical_span turn=$turn source=$quantity field=dependent occurrence=2 first=5 last=5 start=34 last_start=34 end=35 text="3"
@turn.span.7 turn.lexical_span turn=$turn source=$constraint field=marker occurrence=1 first=3 last=3 start=23 last_start=23 end=25 text="in"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=3
```
