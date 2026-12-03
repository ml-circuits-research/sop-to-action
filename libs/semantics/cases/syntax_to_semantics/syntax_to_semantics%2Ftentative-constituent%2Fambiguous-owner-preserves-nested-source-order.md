---
id: "syntax_to_semantics/tentative-constituent/ambiguous-owner-preserves-nested-source-order"
stage: "syntax_to_semantics"
family: "tentative-constituent"
origin: "Authored source and grammar with one ambiguous incoming relation and a clear nested qualifier"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Inspect a map in the 𐐀lder Hall of Alba."
@inspect syntax.clause form=imperative verb="Inspect" complement=$map
@map syntax.nominal dependent="a" head="map"
@in syntax.relation marker="in" from=$inspect to=$hall attachment=ambiguous
@hall syntax.nominal dependent="the" dependent="𐐀lder" head="Hall"
@of syntax.relation marker="of" from=$hall to=$alba
@alba syntax.nominal head="Alba"
@inspect.span turn.lexical_span turn=$turn source=$inspect field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Inspect"
@map.a turn.lexical_span turn=$turn source=$map field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=9 text="a"
@map.head turn.lexical_span turn=$turn source=$map field=head occurrence=1 first=2 last=2 start=10 last_start=10 end=13 text="map"
@in.span turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=3 last=3 start=14 last_start=14 end=16 text="in"
@hall.the turn.lexical_span turn=$turn source=$hall field=dependent occurrence=1 first=4 last=4 start=17 last_start=17 end=20 text="the"
@hall.name turn.lexical_span turn=$turn source=$hall field=dependent occurrence=2 first=5 last=5 start=21 last_start=21 end=27 text="𐐀lder"
@hall.head turn.lexical_span turn=$turn source=$hall field=head occurrence=1 first=6 last=6 start=28 last_start=28 end=32 text="Hall"
@of.span turn.lexical_span turn=$turn source=$of field=marker occurrence=1 first=7 last=7 start=33 last_start=33 end=35 text="of"
@alba.span turn.lexical_span turn=$turn source=$alba field=head occurrence=1 first=8 last=8 start=36 last_start=36 end=40 text="Alba"
```

## Result

### Required

```sop
@map_phrase sem.nominal_phrase turn=$turn root=$map governor=$inspect role=complement policy=$nominal.phrase.policy nominal=$map span=$map.a span=$map.head start=8 end=13 text="a map"
@hall_phrase sem.tentative_nominal_phrase turn=$turn root=$hall governor=$in role=relation_target policy=$nominal.phrase.policy nominal=$hall nominal=$alba relation=$of span=$hall.the span=$hall.name span=$hall.head span=$of.span span=$alba.span start=17 end=40 text="the 𐐀lder Hall of Alba"
@clear_child sem.nominal_phrase turn=$turn root=$alba governor=$of role=relation_target policy=$nominal.phrase.policy nominal=$alba span=$alba.span start=36 end=40 text="Alba"
```

### Forbidden

```sop
@unjustified sem.nominal_phrase turn=$turn root=$hall
```
