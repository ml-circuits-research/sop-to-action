---
id: "syntax_to_plan/exploration-batch/resolved-property-owner/347574f3"
stage: "syntax_to_plan"
family: "resolved-property-owner"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_plan/semantic-reference/extra-adjunct-is-not-discarded; intervention removes sem.reference with its dependent input closure"
inputOrder: ["turn","span","turn.context","focus","ask","question","property","mention","site","candidate","winter","scope","sem.forms.1","sem.forms.4","basis"]
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="What is its capital in winter?"
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 end=11 text="its"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal dependent="its" head="capital"
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@winter syntax.nominal head="winter"
@scope syntax.relation from=$ask to=$winter marker="in"
@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it" token="It"
@sem.forms.4 sem.reference_form field=dependent role=possessor resolution=description_focus token="its" token="Its"
@basis sem.candidate_set turn=$turn mention=$mention span=$span candidate=$candidate
```

## Checks

### Forbidden

```sop
@unlicensed plan.goal
```
