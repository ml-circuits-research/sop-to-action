---
id: "syntax_to_semantics/surface-occurrence/fused-number-preserves-tab-in-boundary-gap"
stage: "syntax_to_semantics"
family: "surface-occurrence"
origin: "Authored numeric surface span followed by a tab and reply command"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is 13 plus 29!\tReply with only the number."
@what syntax.nominal head="What"
@ask syntax.clause form=interrogative verb="is" complement=$what subject=$content
@content syntax.nominal head="13 plus 29!\tReply"
@marker syntax.relation marker="with" from=$ask to=$shape
@shape syntax.nominal dependent="only" dependent="the" head="number"
@what.span turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@is.span turn.lexical_span turn=$turn source=$ask field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@content.span turn.lexical_span turn=$turn source=$content field=head occurrence=1 first=2 last=5 start=8 last_start=20 end=25 text="13 plus 29!\tReply" penultimate_end=18
@marker.span turn.lexical_span turn=$turn source=$marker field=marker occurrence=1 first=6 last=6 start=26 last_start=26 end=30 text="with"
@only.span turn.lexical_span turn=$turn source=$shape field=dependent occurrence=1 first=7 last=7 start=31 last_start=31 end=35 text="only"
@the.span turn.lexical_span turn=$turn source=$shape field=dependent occurrence=2 first=8 last=8 start=36 last_start=36 end=39 text="the"
@number.span turn.lexical_span turn=$turn source=$shape field=head occurrence=1 first=9 last=9 start=40 last_start=40 end=46 text="number"
```

## Result

### Required

```sop
@handoff sem.surface_relation turn=$turn edge=$marker parser_owner=$ask surface_owner=$content target=$shape owner_span=$content.span marker_span=$marker.span target_span=$only.span mode=projected
@formatting sem.answer_obligation turn=$turn owner=$content nominal=$shape boundary=$content.span split=20 token="Reply" relation=$marker surface_relation=$handoff kind=$answer.kind.number
@prefix tool.request_region_result turn=$turn owner=$content boundary=$content.span status=verified start=0 end=20 text="What is 13 plus 29!\t"
@source tool.surface_occurrence_result turn=$turn owner=$content span=$content.span status=verified start=8 end=18 text="13 plus 29" gap="!\t"
```

### Forbidden

```sop
@wrong_owner tool.surface_occurrence_result turn=$turn owner=$ask status=verified
```
