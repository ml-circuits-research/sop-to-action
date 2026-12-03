---
id: "syntax_to_semantics/semantic-reference/duplicate-labels-keep-distinct-aligned-mentions"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/duplicate-labels-keep-distinct-aligned-mentions"
inputOrder: ["turn","span","turn.context","z.antecedent","a.cabinet","property","prior","ask","first.head","second.head","near"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
```

## Request

```sop
@turn turn.input text="Near the crate, the crate stood outside. Its lid was loose."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=7 last=7 start=41 end=44 text="Its"
@z.antecedent syntax.nominal head="crate" dependent="the"
@a.cabinet syntax.nominal head="crate" dependent="the"
@property syntax.nominal head="lid" dependent="Its"
@prior syntax.clause form=declarative verb="stood" subject=$z.antecedent
@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=4 last=4 start=20 end=25 text="crate"
@second.head turn.lexical_span turn=$turn source=$a.cabinet field=head occurrence=1 first=2 last=2 start=9 end=14 text="crate"
@near syntax.relation from=$prior to=$a.cabinet marker="near"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="Its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@local sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$first.head entity="the crate"
@nearby sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$second.head entity="the crate"
@state sem.resolution_state turn=$turn mention=$mention status=ambiguous
```
