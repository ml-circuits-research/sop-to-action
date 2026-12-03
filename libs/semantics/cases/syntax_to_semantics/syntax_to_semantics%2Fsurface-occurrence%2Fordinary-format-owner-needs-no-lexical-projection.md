---
id: "syntax_to_semantics/surface-occurrence/ordinary-format-owner-needs-no-lexical-projection"
stage: "syntax_to_semantics"
family: "surface-occurrence"
origin: "Counterfactual keeping the same text and using a separate formatter clause"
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
@content syntax.nominal head="13 plus 29"
@format syntax.clause form=imperative verb="Reply"
@marker syntax.relation marker="with" from=$format to=$shape
@shape syntax.nominal dependent="only" dependent="the" head="number"
@what.span turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@is.span turn.lexical_span turn=$turn source=$ask field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@content.span turn.lexical_span turn=$turn source=$content field=head occurrence=1 first=2 last=4 start=8 last_start=16 end=18 text="13 plus 29" penultimate_end=15
@format.span turn.lexical_span turn=$turn source=$format field=verb occurrence=1 first=5 last=5 start=20 last_start=20 end=25 text="Reply"
@marker.span turn.lexical_span turn=$turn source=$marker field=marker occurrence=1 first=6 last=6 start=26 last_start=26 end=30 text="with"
@only.span turn.lexical_span turn=$turn source=$shape field=dependent occurrence=1 first=7 last=7 start=31 last_start=31 end=35 text="only"
@the.span turn.lexical_span turn=$turn source=$shape field=dependent occurrence=2 first=8 last=8 start=36 last_start=36 end=39 text="the"
@number.span turn.lexical_span turn=$turn source=$shape field=head occurrence=1 first=9 last=9 start=40 last_start=40 end=46 text="number"
```

## Result

### Required

```sop
@handoff sem.surface_relation turn=$turn edge=$marker parser_owner=$format surface_owner=$format target=$shape owner_span=$format.span marker_span=$marker.span target_span=$only.span mode=written
@formatting sem.answer_obligation turn=$turn owner=$format nominal=$shape boundary=$format.span split=20 token="Reply" relation=$marker surface_relation=$handoff kind=$answer.kind.number
@prefix tool.request_region_result turn=$turn owner=$format boundary=$format.span status=verified start=0 end=20 text="What is 13 plus 29!\t"
```

### Forbidden

```sop
@unnecessary tool.surface_occurrence_result turn=$turn
```
