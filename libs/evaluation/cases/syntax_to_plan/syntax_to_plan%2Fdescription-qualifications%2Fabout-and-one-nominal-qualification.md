---
id: "syntax_to_plan/description-qualifications/about-and-one-nominal-qualification"
stage: "syntax_to_plan"
family: "description-qualifications"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-qualifications/about-and-one-nominal-qualification"
inputOrder: ["turn","request","recipient","subject","about","qualifier","qualification","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","fixture.topic_policy","fixture.topic"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture.topic_policy sem.nominal_phrase_policy marker="of" marker="from" gap=" "
```

## Request

```sop
@turn turn.input text="Tell me about the origins of the Silk Road."
@request syntax.clause form=imperative verb="Tell" complement=$recipient
@recipient syntax.nominal head="me"
@subject syntax.nominal head="origins" dependent="the"
@about syntax.relation marker="about" from=$request to=$subject
@qualifier syntax.nominal head="Road" dependent="the" dependent="Silk"
@qualification syntax.relation marker="of" from=$subject to=$qualifier
@turn.span.1 turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Tell"
@turn.span.2 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="me"
@turn.span.3 turn.lexical_span turn=$turn source=$subject field=head occurrence=1 first=4 last=4 start=18 last_start=18 end=25 text="origins"
@turn.span.4 turn.lexical_span turn=$turn source=$subject field=dependent occurrence=1 first=3 last=3 start=14 last_start=14 end=17 text="the"
@turn.span.5 turn.lexical_span turn=$turn source=$about field=marker occurrence=1 first=2 last=2 start=8 last_start=8 end=13 text="about"
@turn.span.6 turn.lexical_span turn=$turn source=$qualifier field=head occurrence=1 first=8 last=8 start=38 last_start=38 end=42 text="Road"
@turn.span.7 turn.lexical_span turn=$turn source=$qualifier field=dependent occurrence=1 first=6 last=6 start=29 last_start=29 end=32 text="the"
@turn.span.8 turn.lexical_span turn=$turn source=$qualifier field=dependent occurrence=2 first=7 last=7 start=33 last_start=33 end=37 text="Silk"
@turn.span.9 turn.lexical_span turn=$turn source=$qualification field=marker occurrence=1 first=5 last=5 start=26 last_start=26 end=28 text="of"
@fixture.topic sem.nominal_phrase turn=$turn root=$subject governor=$about role=relation_target policy=$fixture.topic_policy nominal=$subject nominal=$qualifier relation=$qualification span=$turn.span.4 span=$turn.span.3 span=$turn.span.9 span=$turn.span.7 span=$turn.span.8 span=$turn.span.6 start=14 end=42 text="the origins of the Silk Road"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="the origins of the Silk Road" topic_phrase=$fixture.topic
```
