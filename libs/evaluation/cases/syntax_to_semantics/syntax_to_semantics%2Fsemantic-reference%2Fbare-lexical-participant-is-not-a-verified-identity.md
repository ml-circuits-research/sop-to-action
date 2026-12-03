---
id: "syntax_to_semantics/semantic-reference/bare-lexical-participant-is-not-a-verified-identity"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/bare-lexical-participant-is-not-a-verified-identity"
inputOrder: ["turn","span","turn.context","z.antecedent","property","prior","ask","first.head"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
```

## Request

```sop
@turn turn.input text="Magnolia moved. Its lid was loose."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=16 end=19 text="Its"
@z.antecedent syntax.nominal head="Magnolia"
@property syntax.nominal head="lid" dependent="Its"
@prior syntax.clause form=declarative verb="moved" subject=$z.antecedent
@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=0 last=0 start=0 end=8 text="Magnolia"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="Its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@local sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$first.head entity="Magnolia"
@state sem.resolution_state turn=$turn mention=$mention status=candidate_only candidate=$local
```
