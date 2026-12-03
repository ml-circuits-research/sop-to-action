---
id: "syntax_to_plan/description-qualifications/modal-with-owned-nested-of-phrases"
stage: "syntax_to_plan"
family: "description-qualifications"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-qualifications/modal-with-owned-nested-of-phrases"
inputOrder: ["turn","request","actor","subject","voyages","explorer","outer_of","of","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","turn.span.10","fixture.topic_policy","fixture.topic"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture.topic_policy sem.nominal_phrase_policy marker="of" marker="from" gap=" "
```

## Request

```sop
@turn turn.input text="Could you describe the instruments of voyages of Zheng He?"
@request syntax.clause form=interrogative verb="describe" auxiliary="Could" subject=$actor complement=$subject
@actor syntax.nominal head="you"
@subject syntax.nominal head="instruments" dependent="the"
@voyages syntax.nominal head="voyages"
@explorer syntax.nominal head="He" dependent="Zheng"
@outer_of syntax.relation marker="of" from=$subject to=$voyages
@of syntax.relation marker="of" from=$voyages to=$explorer
@turn.span.1 turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=2 last=2 start=10 last_start=10 end=18 text="describe"
@turn.span.2 turn.lexical_span turn=$turn source=$request field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Could"
@turn.span.3 turn.lexical_span turn=$turn source=$actor field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.4 turn.lexical_span turn=$turn source=$subject field=head occurrence=1 first=4 last=4 start=23 last_start=23 end=34 text="instruments"
@turn.span.5 turn.lexical_span turn=$turn source=$subject field=dependent occurrence=1 first=3 last=3 start=19 last_start=19 end=22 text="the"
@turn.span.6 turn.lexical_span turn=$turn source=$voyages field=head occurrence=1 first=6 last=6 start=38 last_start=38 end=45 text="voyages"
@turn.span.7 turn.lexical_span turn=$turn source=$explorer field=head occurrence=1 first=9 last=9 start=55 last_start=55 end=57 text="He"
@turn.span.8 turn.lexical_span turn=$turn source=$explorer field=dependent occurrence=1 first=8 last=8 start=49 last_start=49 end=54 text="Zheng"
@turn.span.9 turn.lexical_span turn=$turn source=$outer_of field=marker occurrence=1 first=5 last=5 start=35 last_start=35 end=37 text="of"
@turn.span.10 turn.lexical_span turn=$turn source=$of field=marker occurrence=1 first=7 last=7 start=46 last_start=46 end=48 text="of"
@fixture.topic sem.nominal_phrase turn=$turn root=$subject governor=$request role=complement policy=$fixture.topic_policy nominal=$subject nominal=$voyages nominal=$explorer relation=$outer_of relation=$of span=$turn.span.5 span=$turn.span.4 span=$turn.span.9 span=$turn.span.6 span=$turn.span.10 span=$turn.span.8 span=$turn.span.7 start=19 end=57 text="the instruments of voyages of Zheng He"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="the instruments of voyages of Zheng He" topic_phrase=$fixture.topic
```
