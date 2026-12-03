---
id: "syntax_to_plan/semantic-reference/non-property-use-has-no-plan"
stage: "syntax_to_plan"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_plan/semantic-reference/non-property-use-has-no-plan"
inputOrder: ["turn","span","turn.context","focus","ask","property","mention","site","candidate","ref","sem.forms.1","sem.forms.4","basis","state"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="Its coat is red."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=0 last=0 start=0 end=3 text="Its"
@ask syntax.clause form=declarative verb="is" modifier="red" subject=$property
@property syntax.nominal head="coat" dependent="Its"
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="Its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@ref sem.reference turn=$turn context=$turn.context candidate=$candidate site=$site mention=$mention governor=$ask binding=possessive_role focus=$focus entity="Portugal"
@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it" token="It"
@sem.forms.4 sem.reference_form field=dependent role=possessor resolution=description_focus token="its" token="Its"
@basis sem.candidate_set turn=$turn mention=$mention span=$span candidate=$candidate
@state sem.resolution_state turn=$turn mention=$mention basis=$basis status=bound candidate=$candidate reference=$ref
```

## Result

### Variant 1

```sop
# empty
```
