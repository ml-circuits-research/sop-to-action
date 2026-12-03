---
id: "syntax_to_semantics/semantic-reference/a-common-noun-is-eligible-in-an-actual-participant-role"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/a-common-noun-is-eligible-in-an-actual-participant-role"
inputOrder: ["turn","span","turn.context","z.antecedent","property","prior","ask","first.head"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
```

## Request

```sop
@turn turn.input text="The object rolled. Its label was loose."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=3 last=3 start=19 end=22 text="Its"
@z.antecedent syntax.nominal head="object" dependent="The"
@property syntax.nominal head="label" dependent="Its"
@prior syntax.clause form=declarative verb="rolled" subject=$z.antecedent
@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=1 last=1 start=4 end=10 text="object"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="Its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@local sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$first.head entity="The object"
@state sem.resolution_state turn=$turn mention=$mention status=candidate_only candidate=$local
```
