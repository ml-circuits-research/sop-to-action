---
id: "syntax_to_plan/description-qualifications/reserves-from-with-an-aligned-constituent"
stage: "syntax_to_plan"
family: "description-qualifications"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-qualifications/reserves-from-with-an-aligned-constituent"
inputOrder: ["turn","request","subject","qualifier","qualification","publisher","from","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","fixture.topic_policy","fixture.topic"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture.topic_policy sem.nominal_phrase_policy marker="of" marker="from" gap=" "
```

## Request

```sop
@turn turn.input text="Describe the history of steam engines from Reuters."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="history" dependent="the"
@qualifier syntax.nominal head="engines" dependent="steam"
@qualification syntax.relation marker="of" from=$subject to=$qualifier
@publisher syntax.nominal head="Reuters"
@from syntax.relation marker="from" from=$subject to=$publisher
@turn.span.1 turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Describe"
@turn.span.2 turn.lexical_span turn=$turn source=$subject field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=20 text="history"
@turn.span.3 turn.lexical_span turn=$turn source=$subject field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=12 text="the"
@turn.span.4 turn.lexical_span turn=$turn source=$qualifier field=head occurrence=1 first=5 last=5 start=30 last_start=30 end=37 text="engines"
@turn.span.5 turn.lexical_span turn=$turn source=$qualifier field=dependent occurrence=1 first=4 last=4 start=24 last_start=24 end=29 text="steam"
@turn.span.6 turn.lexical_span turn=$turn source=$qualification field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=23 text="of"
@turn.span.7 turn.lexical_span turn=$turn source=$publisher field=head occurrence=1 first=7 last=7 start=43 last_start=43 end=50 text="Reuters"
@turn.span.8 turn.lexical_span turn=$turn source=$from field=marker occurrence=1 first=6 last=6 start=38 last_start=38 end=42 text="from"
@fixture.topic sem.nominal_phrase turn=$turn root=$subject governor=$request role=complement policy=$fixture.topic_policy nominal=$subject nominal=$qualifier nominal=$publisher relation=$qualification relation=$from span=$turn.span.3 span=$turn.span.2 span=$turn.span.6 span=$turn.span.5 span=$turn.span.4 span=$turn.span.8 span=$turn.span.7 start=9 end=50 text="the history of steam engines from Reuters"
```

## Result

### Variant 1

```sop
# empty
```
