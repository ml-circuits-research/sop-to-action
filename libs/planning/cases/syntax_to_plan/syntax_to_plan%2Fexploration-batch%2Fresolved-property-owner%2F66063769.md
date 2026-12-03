---
id: "syntax_to_plan/exploration-batch/resolved-property-owner/66063769"
stage: "syntax_to_plan"
family: "resolved-property-owner"
origin: "authored historical witness boundary case; intervention removes sem.reference with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
@closed session.history_boundary turn=3 source_id="incompatible-turn"
@archive session.history_view source_turn=3 current_turn=9 input=$focus input=$closed
```

## Request

```sop
@turn turn.input text="What is its capital?"
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 end=11 text="its"
@turn.context turn.context number=9
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal dependent="its" head="capital"
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it" token="It"
@sem.forms.4 sem.reference_form field=dependent role=possessor resolution=description_focus token="its" token="Its"
@basis sem.candidate_set turn=$turn mention=$mention span=$span candidate=$candidate
```

## Checks

### Forbidden

```sop
@unlicensed plan.goal
```
