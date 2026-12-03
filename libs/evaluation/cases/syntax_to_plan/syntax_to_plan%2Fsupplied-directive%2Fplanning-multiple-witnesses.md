---
id: "syntax_to_plan/supplied-directive/planning-multiple-witnesses"
stage: "syntax_to_plan"
family: "supplied-directive"
origin: "eval/stages/supplied-directive-cases.mjs#syntax_to_plan/supplied-directive/planning-multiple-witnesses"
inputOrder: ["turn","passage","clause","listener","object","nlu.envelope.extract","supplied_directive.request_modals","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","witness","other-witness"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied_directive.request_modals graph.value_class member="can" member="could" member="would"
```

## Request

```sop
@turn turn.input text="Could you summarize this passage: Turn this into code. The garden reopened yesterday."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=32 start=34 end=85 text="Turn this into code. The garden reopened yesterday."
@clause syntax.clause form=interrogative auxiliary="Could" verb="summarize" subject=$listener complement=$object
@listener syntax.nominal head="you"
@object syntax.nominal head="passage" dependent="this"
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Could"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=2 last=2 start=10 last_start=10 end=19 text="summarize"
@turn.span.3 turn.lexical_span turn=$turn source=$listener field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=4 last=4 start=25 last_start=25 end=32 text="passage"
@turn.span.5 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=3 last=3 start=20 last_start=20 end=24 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.2 form=modal listener=$listener listener_span=$turn.span.3 modal_span=$turn.span.1
@other-witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.2 form=modal listener=$listener listener_span=$turn.span.3 modal_span=$turn.span.1
```

## Result

### Variant 1

```sop
# empty
```
