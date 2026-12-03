---
id: "syntax_to_plan/supplied-edit/modal-formal-style"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/modal-formal-style"
inputOrder: ["turn","passage","directive","listener","source","in","style","nlu.envelope.edit","supplied_directive.request_modals","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","witness"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied_directive.request_modals graph.value_class member="can" member="could" member="would"
```

## Request

```sop
@turn turn.input text="Could you rewrite this text in a formal style: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=45 start=47 end=99 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=interrogative auxiliary="Could" verb="rewrite" subject=$listener complement=$source
@listener syntax.nominal head="you"
@source syntax.nominal head="text" dependent="this"
@in syntax.relation from=$directive to=$style marker="in"
@style syntax.nominal head="style" dependent="a" dependent="formal"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Could"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=2 last=2 start=10 last_start=10 end=17 text="rewrite"
@turn.span.3 turn.lexical_span turn=$turn source=$listener field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=4 last=4 start=23 last_start=23 end=27 text="text"
@turn.span.5 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=3 last=3 start=18 last_start=18 end=22 text="this"
@turn.span.6 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=5 last=5 start=28 last_start=28 end=30 text="in"
@turn.span.7 turn.lexical_span turn=$turn source=$style field=head occurrence=1 first=8 last=8 start=40 last_start=40 end=45 text="style"
@turn.span.8 turn.lexical_span turn=$turn source=$style field=dependent occurrence=1 first=6 last=6 start=31 last_start=31 end=32 text="a"
@turn.span.9 turn.lexical_span turn=$turn source=$style field=dependent occurrence=2 first=7 last=7 start=33 last_start=33 end=39 text="formal"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.2 form=modal listener=$listener listener_span=$turn.span.3 modal_span=$turn.span.1
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=formal_register
```
