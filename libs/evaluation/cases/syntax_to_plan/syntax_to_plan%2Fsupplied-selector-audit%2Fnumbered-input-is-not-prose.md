---
id: "syntax_to_plan/supplied-selector-audit/numbered-input-is-not-prose"
stage: "syntax_to_plan"
family: "supplied-selector-audit"
origin: "eval/stages/supplied-selector-audit-cases.mjs#syntax_to_plan/supplied-selector-audit/numbered-input-is-not-prose"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Summarize this numbered list in one sentence: 1. Spruce fell.\n2. Pelicans nested."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=44 start=46 end=81 text="1. Spruce fell.\n2. Pelicans nested."
@clause syntax.clause form=imperative verb="Summarize" complement=$object
@object syntax.nominal dependent="this" dependent="numbered" head="list"
@link syntax.relation marker="in" from=$clause to=$count
@count syntax.nominal dependent="one" head="sentence"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=9 text="Summarize"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=10 last_start=10 end=14 text="this"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=2 first=2 last=2 start=15 last_start=15 end=23 text="numbered"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=3 last=3 start=24 last_start=24 end=28 text="list"
@turn.span.5 turn.lexical_span turn=$turn source=$link field=marker occurrence=1 first=4 last=4 start=29 last_start=29 end=31 text="in"
@turn.span.6 turn.lexical_span turn=$turn source=$count field=dependent occurrence=1 first=5 last=5 start=32 last_start=32 end=35 text="one"
@turn.span.7 turn.lexical_span turn=$turn source=$count field=head occurrence=1 first=6 last=6 start=36 last_start=36 end=44 text="sentence"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
