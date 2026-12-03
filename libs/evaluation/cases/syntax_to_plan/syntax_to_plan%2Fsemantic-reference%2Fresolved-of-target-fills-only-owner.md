---
id: "syntax_to_plan/semantic-reference/resolved-of-target-fills-only-owner"
stage: "syntax_to_plan"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_plan/semantic-reference/resolved-of-target-fills-only-owner"
inputOrder: ["turn","span","turn.context","focus","ask","question","of","property","pronoun","mention","site","candidate","ref","sem.forms.1","sem.forms.4","basis","state"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="What is the capital of it?"
@span turn.lexical_span turn=$turn source=$pronoun field=head occurrence=1 first=5 last=5 start=23 end=25 text="it"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@of syntax.relation from=$property to=$pronoun marker="of"
@property syntax.nominal head="capital" dependent="the"
@pronoun syntax.nominal head="it"
@mention sem.mention turn=$turn form=$sem.forms.1 nominal=$pronoun span=$span role=referent token="it"
@site sem.reference_site turn=$turn mention=$mention governor=$of binding=prepositional_object
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@ref sem.reference turn=$turn context=$turn.context candidate=$candidate site=$site mention=$mention governor=$of binding=prepositional_object focus=$focus entity="Portugal"
@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it" token="It"
@sem.forms.4 sem.reference_form field=dependent role=possessor resolution=description_focus token="its" token="Its"
@basis sem.candidate_set turn=$turn mention=$mention span=$span candidate=$candidate
@state sem.resolution_state turn=$turn mention=$mention basis=$basis status=bound candidate=$candidate reference=$ref
```

## Result

### Variant 1

```sop
@goal plan.goal source=$ask context=$focus property_nominal=$property property_source=$ref relation=capital label="Portugal"
```
