---
id: "syntax_to_semantics/semantic-reference/embedded-context-does-not-propose-an-antecedent"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/embedded-context-does-not-propose-an-antecedent"
inputOrder: ["turn","span","turn.context","z.antecedent","property","prior","ask","first.head","condition"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
```

## Request

```sop
@turn turn.input text="If the crate stood outside, its lid was loose."
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=5 last=5 start=28 end=31 text="its"
@z.antecedent syntax.nominal head="crate" dependent="The"
@property syntax.nominal head="lid" dependent="its"
@prior syntax.clause form=declarative verb="stood" subject=$z.antecedent
@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"
@first.head turn.lexical_span turn=$turn source=$z.antecedent field=head occurrence=1 first=2 last=2 start=7 end=12 text="crate"
@condition syntax.relation from=$ask to=$prior marker="If"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@state sem.resolution_state turn=$turn mention=$mention status=no_candidate
```
