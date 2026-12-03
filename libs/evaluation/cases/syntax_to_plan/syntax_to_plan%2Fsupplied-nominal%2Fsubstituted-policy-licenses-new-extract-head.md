---
id: "syntax_to_plan/supplied-nominal/substituted-policy-licenses-new-extract-head"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/substituted-policy-licenses-new-extract-head"
withoutDefaults: ["supplied.nominal.source_nouns"]
inputOrder: ["turn","passage","clause","object","nlu.envelope.extract","turn.span.1","turn.span.2","turn.span.3","witness","supplied.nominal.source_nouns"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied.nominal.source_nouns graph.value_class member="briefing"
```

## Request

```sop
@turn turn.input text="Summarize this briefing: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=23 start=25 end=74 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Summarize" complement=$object
@object syntax.nominal head="briefing" dependent="this"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=15 last_start=15 end=23 text="briefing"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=14 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.extract_goal source=$clause passage=$passage mode=max
```
