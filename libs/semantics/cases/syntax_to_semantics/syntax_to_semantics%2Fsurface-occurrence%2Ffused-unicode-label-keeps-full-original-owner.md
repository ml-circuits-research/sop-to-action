---
id: "syntax_to_semantics/surface-occurrence/fused-unicode-label-keeps-full-original-owner"
stage: "syntax_to_semantics"
family: "surface-occurrence"
origin: "Authored fused Unicode label and separate formatting marker"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is the capital of 𐐀lder-Hall? Answer in one word."
@what syntax.nominal head="What"
@ask syntax.clause form=interrogative verb="is" complement=$what subject=$property
@property syntax.nominal dependent="the" head="capital"
@of syntax.relation marker="of" from=$property to=$content
@content syntax.nominal head="𐐀lder-Hall? Answer"
@marker syntax.relation marker="in" from=$ask to=$shape
@shape syntax.nominal dependent="one" head="word"
@what.span turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@is.span turn.lexical_span turn=$turn source=$ask field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@property.the turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=11 text="the"
@property.head turn.lexical_span turn=$turn source=$property field=head occurrence=1 first=3 last=3 start=12 last_start=12 end=19 text="capital"
@of.span turn.lexical_span turn=$turn source=$of field=marker occurrence=1 first=4 last=4 start=20 last_start=20 end=22 text="of"
@content.span turn.lexical_span turn=$turn source=$content field=head occurrence=1 first=5 last=7 start=23 last_start=36 end=42 text="𐐀lder-Hall? Answer" penultimate_end=34
@marker.span turn.lexical_span turn=$turn source=$marker field=marker occurrence=1 first=8 last=8 start=43 last_start=43 end=45 text="in"
@one.span turn.lexical_span turn=$turn source=$shape field=dependent occurrence=1 first=9 last=9 start=46 last_start=46 end=49 text="one"
@word.span turn.lexical_span turn=$turn source=$shape field=head occurrence=1 first=10 last=10 start=50 last_start=50 end=54 text="word"
```

## Result

### Required

```sop
@handoff sem.surface_relation turn=$turn edge=$marker parser_owner=$ask surface_owner=$content target=$shape owner_span=$content.span marker_span=$marker.span target_span=$one.span mode=projected
@formatting sem.answer_obligation turn=$turn owner=$content nominal=$shape boundary=$content.span split=36 token="Answer" relation=$marker surface_relation=$handoff kind=$answer.kind.word
@prefix tool.request_region_result turn=$turn owner=$content boundary=$content.span status=verified start=0 end=36 text="What is the capital of 𐐀lder-Hall? "
@source tool.surface_occurrence_result turn=$turn owner=$content span=$content.span status=verified start=23 end=34 text="𐐀lder-Hall" gap="? "
```

### Forbidden

```sop
@wrong_owner tool.surface_occurrence_result turn=$turn owner=$ask status=verified
```
