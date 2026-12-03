---
id: "syntax_to_semantics/semantic-reference/all-earlier-governed-participants-remain-candidates"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/all-earlier-governed-participants-remain-candidates"
inputOrder: ["turn","span","turn.context","z.antecedent","a.cabinet","property","prior","ask","first.head","cabinet.head","near"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
```

## Request

```sop
@turn turn.input text="The crate stood near the cabinet. Its lid was loose."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=6 last=6 start=34 end=37 text="Its"
@z.antecedent syntax.nominal head="crate" dependent="The"
@a.cabinet syntax.nominal head="cabinet" dependent="the"
@property syntax.nominal head="lid" dependent="Its"
@prior syntax.clause form=declarative verb="stood" subject=$z.antecedent
@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=1 last=1 start=4 end=9 text="crate"
@cabinet.head turn.lexical_span turn=$turn source=$a.cabinet field=head occurrence=1 first=5 last=5 start=25 end=32 text="cabinet"
@near syntax.relation from=$prior to=$a.cabinet marker="near"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="Its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@local sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$first.head entity="The crate"
@nearby sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$cabinet.head entity="the cabinet"
@state sem.resolution_state turn=$turn mention=$mention status=ambiguous
```
