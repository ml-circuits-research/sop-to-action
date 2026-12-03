---
id: "syntax_to_semantics/semantic-reference/a-copular-predicate-is-not-a-participant"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/a-copular-predicate-is-not-a-participant"
inputOrder: ["turn","span","turn.context","z.antecedent","property","predicate","prior","ask","first.head","predicate.head"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
```

## Request

```sop
@turn turn.input text="The crate was a container. Its lid was loose."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=5 last=5 start=27 end=30 text="Its"
@z.antecedent syntax.nominal head="crate" dependent="The"
@property syntax.nominal head="lid" dependent="Its"
@predicate syntax.nominal head="container" dependent="a"
@prior syntax.clause form=declarative verb="was" subject=$z.antecedent complement=$predicate
@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=1 last=1 start=4 end=9 text="crate"
@predicate.head turn.lexical_span turn=$turn source=$predicate field=head occurrence=1 first=4 last=4 start=16 end=25 text="container"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="Its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@local sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$first.head entity="The crate"
@state sem.resolution_state turn=$turn mention=$mention status=candidate_only candidate=$local
```
