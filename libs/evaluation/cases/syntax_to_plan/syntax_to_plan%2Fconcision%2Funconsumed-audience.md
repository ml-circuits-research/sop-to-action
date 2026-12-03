---
id: "syntax_to_plan/concision/unconsumed-audience"
stage: "syntax_to_plan"
family: "concision"
origin: "eval/stages/concision-cases.mjs#syntax_to_plan/concision/unconsumed-audience"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Polish this more concise for apprentices: In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=40 start=42 end=148 text="In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@directive syntax.clause form=imperative verb="Polish" complement=$target modifier="concise"
@target syntax.nominal head="more" dependent="this"
@audience syntax.nominal head="apprentices"
@limit syntax.relation from=$directive to=$audience marker="for"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="polish" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Polish"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=3 last=3 start=17 last_start=17 end=24 text="concise"
@turn.span.3 turn.lexical_span turn=$turn source=$target field=head occurrence=1 first=2 last=2 start=12 last_start=12 end=16 text="more"
@turn.span.4 turn.lexical_span turn=$turn source=$target field=dependent occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="this"
@turn.span.5 turn.lexical_span turn=$turn source=$audience field=head occurrence=1 first=5 last=5 start=29 last_start=29 end=40 text="apprentices"
@turn.span.6 turn.lexical_span turn=$turn source=$limit field=marker occurrence=1 first=4 last=4 start=25 last_start=25 end=28 text="for"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="polish" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
