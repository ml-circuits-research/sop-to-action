---
id: "syntax_to_plan/supplied-edit/polite-modal-professional-email-source"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/polite-modal-professional-email-source"
inputOrder: ["turn","passage","directive","listener","source","nlu.envelope.edit","supplied_directive.request_modals","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","witness"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied_directive.request_modals graph.value_class member="can" member="could" member="would"
```

## Request

```sop
@turn turn.input text="Would you please make this email more professional: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=50 start=52 end=104 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=interrogative auxiliary="Would" verb="make" subject=$listener complement=$source discourse="please" modifier="more" modifier="professional"
@listener syntax.nominal head="you"
@source syntax.nominal head="email" dependent="this"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="make" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Would"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=3 last=3 start=17 last_start=17 end=21 text="make"
@turn.span.3 turn.lexical_span turn=$turn source=$directive field=discourse occurrence=1 first=2 last=2 start=10 last_start=10 end=16 text="please"
@turn.span.4 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=6 last=6 start=33 last_start=33 end=37 text="more"
@turn.span.5 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=2 first=7 last=7 start=38 last_start=38 end=50 text="professional"
@turn.span.6 turn.lexical_span turn=$turn source=$listener field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.7 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=5 last=5 start=27 last_start=27 end=32 text="email"
@turn.span.8 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=4 last=4 start=22 last_start=22 end=26 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="make" verb_span=$turn.span.2 form=modal listener=$listener listener_span=$turn.span.6 modal_span=$turn.span.1
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
