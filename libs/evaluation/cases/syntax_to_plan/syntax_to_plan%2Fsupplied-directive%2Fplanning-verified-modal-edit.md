---
id: "syntax_to_plan/supplied-directive/planning-verified-modal-edit"
stage: "syntax_to_plan"
family: "supplied-directive"
origin: "eval/stages/supplied-directive-cases.mjs#syntax_to_plan/supplied-directive/planning-verified-modal-edit"
inputOrder: ["turn","passage","clause","listener","object","nlu.envelope.edit","supplied_directive.request_modals","turn.span.1","turn.span.2","turn.span.3","turn.span.4","witness"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied_directive.request_modals graph.value_class member="can" member="could" member="would"
```

## Request

```sop
@turn turn.input text="Could you expand contractions: Turn this into code. The garden reopened yesterday."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=29 start=31 end=82 text="Turn this into code. The garden reopened yesterday."
@clause syntax.clause form=interrogative auxiliary="Could" verb="expand" subject=$listener complement=$object
@listener syntax.nominal head="you"
@object syntax.nominal head="contractions"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="expand" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Could"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=2 last=2 start=10 last_start=10 end=16 text="expand"
@turn.span.3 turn.lexical_span turn=$turn source=$listener field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=3 last=3 start=17 last_start=17 end=29 text="contractions"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$clause verb="expand" verb_span=$turn.span.2 form=modal listener=$listener listener_span=$turn.span.3 modal_span=$turn.span.1
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions
```
