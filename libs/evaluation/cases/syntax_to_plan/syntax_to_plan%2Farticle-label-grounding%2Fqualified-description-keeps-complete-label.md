---
id: "syntax_to_plan/article-label-grounding/qualified-description-keeps-complete-label"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/qualified-description-keeps-complete-label"
inputOrder: ["turn","question","target","qualifier","qualification","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","fixture.topic_policy","fixture.topic"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture.topic_policy sem.nominal_phrase_policy marker="of" marker="from" gap=" "
```

## Request

```sop
@turn turn.input text="Describe the origin of tides."
@question syntax.clause form=imperative verb="Describe" complement=$target
@target syntax.nominal dependent="the" head="origin"
@qualifier syntax.nominal head="tides"
@qualification syntax.relation marker="of" from=$target to=$qualifier
@turn.span.1 turn.lexical_span turn=$turn source=$question field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Describe"
@turn.span.2 turn.lexical_span turn=$turn source=$target field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=12 text="the"
@turn.span.3 turn.lexical_span turn=$turn source=$target field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=19 text="origin"
@turn.span.4 turn.lexical_span turn=$turn source=$qualifier field=head occurrence=1 first=4 last=4 start=23 last_start=23 end=28 text="tides"
@turn.span.5 turn.lexical_span turn=$turn source=$qualification field=marker occurrence=1 first=3 last=3 start=20 last_start=20 end=22 text="of"
@fixture.topic sem.nominal_phrase turn=$turn root=$target governor=$question role=complement policy=$fixture.topic_policy nominal=$target nominal=$qualifier relation=$qualification span=$turn.span.2 span=$turn.span.3 span=$turn.span.5 span=$turn.span.4 start=9 end=28 text="the origin of tides"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=description label="the origin of tides" topic_phrase=$fixture.topic
```
