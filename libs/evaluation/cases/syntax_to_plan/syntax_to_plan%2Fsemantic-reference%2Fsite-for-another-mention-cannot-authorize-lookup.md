---
id: "syntax_to_plan/semantic-reference/site-for-another-mention-cannot-authorize-lookup"
stage: "syntax_to_plan"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_plan/semantic-reference/site-for-another-mention-cannot-authorize-lookup"
inputOrder: ["turn","span","turn.context","focus","ask","question","property","mention","another","candidate","ref","site","sem.forms.1","sem.forms.4","basis","state"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="What is its capital?"
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 end=11 text="its"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal dependent="its" head="capital"
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="its"
@another sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="its"
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@ref sem.reference turn=$turn context=$turn.context candidate=$candidate site=$site mention=$mention governor=$ask binding=possessive_role focus=$focus entity="Portugal"
@site sem.reference_site turn=$turn mention=$another governor=$ask binding=possessive_role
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
