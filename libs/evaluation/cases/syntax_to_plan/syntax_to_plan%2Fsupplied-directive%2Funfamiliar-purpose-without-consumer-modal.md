---
id: "syntax_to_plan/supplied-directive/unfamiliar-purpose-without-consumer-modal"
stage: "syntax_to_plan"
family: "supplied-directive"
origin: "eval/stages/supplied-directive-cases.mjs#syntax_to_plan/supplied-directive/unfamiliar-purpose-without-consumer-modal"
inputOrder: ["turn","passage","nlu.envelope.annotation","nlu.layout.passage","clause","listener","object","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","witness","supplied_directive.request_modals"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied_directive.request_modals graph.value_class member="can" member="could" member="would"
```

## Request

```sop
@turn turn.input text="Could you annotate this passage: Turn this into code. The garden reopened yesterday."
@passage turn.passage turn=$turn boundary="nlu.envelope.annotation" directive_end=31 start=33 end=84 text="Turn this into code. The garden reopened yesterday."
@nlu.envelope.annotation nlu.source_envelope purpose=annotate verb="annotate" layout_policy=$nlu.layout.passage max_header=256 directive_role=affirmative_operation
@nlu.layout.passage nlu.source_layout separator=":" form=line form=question_line address="can you" address="can you please" address="please can you" address="could you" address="could you please" address="please could you" address="would you" address="would you please" address="please would you" address="can you not" address="could you not" address="would you not" address="do not" address="please do not"
@clause syntax.clause form=interrogative auxiliary="Could" verb="annotate" subject=$listener complement=$object
@listener syntax.nominal head="you"
@object syntax.nominal head="passage" dependent="this"
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Could"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=2 last=2 start=10 last_start=10 end=18 text="annotate"
@turn.span.3 turn.lexical_span turn=$turn source=$listener field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=4 last=4 start=24 last_start=24 end=31 text="passage"
@turn.span.5 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=3 last=3 start=19 last_start=19 end=23 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.annotation clause=$clause verb="annotate" verb_span=$turn.span.2 form=modal listener=$listener listener_span=$turn.span.3 modal_span=$turn.span.1
```

## Result

### Variant 1

```sop
# empty
```
