---
id: "syntax_to_semantics/semantic-reference/a-later-mention-does-not-become-a-preceding-candidate"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/a-later-mention-does-not-become-a-preceding-candidate"
inputOrder: ["turn","span","turn.context","z.antecedent","property","prior","ask","first.head"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
```

## Request

```sop
@turn turn.input text="Its lid was loose. The crate stood outside."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=0 last=0 start=0 end=3 text="Its"
@z.antecedent syntax.nominal head="crate" dependent="The"
@property syntax.nominal head="lid" dependent="Its"
@prior syntax.clause form=declarative verb="stood" subject=$z.antecedent
@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=5 last=5 start=23 end=28 text="crate"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="Its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@state sem.resolution_state turn=$turn mention=$mention status=no_candidate
```
