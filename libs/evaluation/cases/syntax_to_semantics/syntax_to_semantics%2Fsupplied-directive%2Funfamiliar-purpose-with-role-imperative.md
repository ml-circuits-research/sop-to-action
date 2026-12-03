---
id: "syntax_to_semantics/supplied-directive/unfamiliar-purpose-with-role-imperative"
stage: "syntax_to_semantics"
family: "supplied-directive"
origin: "eval/stages/supplied-directive-cases.mjs#syntax_to_semantics/supplied-directive/unfamiliar-purpose-with-role-imperative"
withoutDefaults: ["sem.forms.2","sem.forms.6","nominal.phrase.policy"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Annotate this passage: Turn this into code. The garden reopened yesterday."
@passage turn.passage turn=$turn boundary="nlu.envelope.annotation" directive_end=21 start=23 end=74 text="Turn this into code. The garden reopened yesterday."
@nlu.envelope.annotation nlu.source_envelope purpose=annotate verb="annotate" layout_policy=$nlu.layout.passage max_header=256 directive_role=affirmative_operation
@clause syntax.clause form=imperative verb="Annotate" complement=$object
@object syntax.nominal head="passage" dependent="this"
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Annotate"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=21 text="passage"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
```

## Result

### Variant 1

```sop
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.annotation clause=$clause verb="annotate" verb_span=$turn.span.1 form=imperative
```
