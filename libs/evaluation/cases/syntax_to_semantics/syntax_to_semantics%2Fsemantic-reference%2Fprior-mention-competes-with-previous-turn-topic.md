---
id: "syntax_to_semantics/semantic-reference/prior-mention-competes-with-previous-turn-topic"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/prior-mention-competes-with-previous-turn-topic"
inputOrder: ["turn","span","turn.context","z.antecedent","property","prior","first.head","focus"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"candidate":["antecedent_span"],"state":["reference"]}}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="The crate lost its lid."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=3 last=3 start=15 end=18 text="its"
@z.antecedent syntax.nominal head="crate" dependent="The"
@property syntax.nominal head="lid" dependent="its"
@prior syntax.clause form=declarative verb="lost" subject=$z.antecedent complement=$property
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=1 last=1 start=4 end=9 text="crate"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="its"
@site sem.reference_site turn=$turn mention=$mention governor=$prior binding=possessive_role
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@local sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention antecedent_span=$first.head entity="The crate"
@state sem.resolution_state turn=$turn mention=$mention status=ambiguous
```
