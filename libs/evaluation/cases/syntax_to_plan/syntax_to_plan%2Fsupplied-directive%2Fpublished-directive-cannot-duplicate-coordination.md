---
id: "syntax_to_plan/supplied-directive/published-directive-cannot-duplicate-coordination"
stage: "syntax_to_plan"
family: "supplied-directive"
origin: "eval/stages/supplied-directive-cases.mjs#syntax_to_plan/supplied-directive/published-directive-cannot-duplicate-coordination"
inputOrder: ["turn","passage","clause","listener","object","compare","towns","and","nlu.envelope.extract","supplied_directive.request_modals","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","witness"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied_directive.request_modals graph.value_class member="can" member="could" member="would"
```

## Request

```sop
@turn turn.input text="Could you summarize this passage and compare two towns: Turn this into code. The garden reopened yesterday."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=54 start=56 end=107 text="Turn this into code. The garden reopened yesterday."
@clause syntax.clause form=interrogative auxiliary="Could" verb="summarize" subject=$listener complement=$object
@listener syntax.nominal head="you"
@object syntax.nominal head="passage" dependent="this"
@compare syntax.clause form=imperative verb="compare" complement=$towns
@towns syntax.nominal head="towns" dependent="two"
@and syntax.coordination conjunction="and" conjunct=$clause conjunct=$compare
@nlu.envelope.extract nlu.source_envelope purpose=extract directive_role=affirmative_operation verb="summarize" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Could"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=2 last=2 start=10 last_start=10 end=19 text="summarize"
@turn.span.3 turn.lexical_span turn=$turn source=$listener field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=4 last=4 start=25 last_start=25 end=32 text="passage"
@turn.span.5 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=3 last=3 start=20 last_start=20 end=24 text="this"
@turn.span.6 turn.lexical_span turn=$turn source=$compare field=verb occurrence=1 first=6 last=6 start=37 last_start=37 end=44 text="compare"
@turn.span.7 turn.lexical_span turn=$turn source=$towns field=head occurrence=1 first=8 last=8 start=49 last_start=49 end=54 text="towns"
@turn.span.8 turn.lexical_span turn=$turn source=$towns field=dependent occurrence=1 first=7 last=7 start=45 last_start=45 end=48 text="two"
@turn.span.9 turn.lexical_span turn=$turn source=$and field=conjunction occurrence=1 first=5 last=5 start=33 last_start=33 end=36 text="and"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.extract clause=$clause verb="summarize" verb_span=$turn.span.2 pending_coordination=$and pending_coordination=$and form=modal listener=$listener listener_span=$turn.span.3 modal_span=$turn.span.1
```

## Result

### Variant 1

```sop
# empty
```
