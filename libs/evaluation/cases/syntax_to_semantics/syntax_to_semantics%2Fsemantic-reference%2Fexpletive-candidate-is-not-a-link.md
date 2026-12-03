---
id: "syntax_to_semantics/semantic-reference/expletive-candidate-is-not-a-link"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/expletive-candidate-is-not-a-link"
inputOrder: ["turn","span","turn.context","focus","clause","pronoun"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="It is cold."
@span turn.lexical_span turn=$turn source=$pronoun field=head occurrence=1 first=0 last=0 start=0 end=2 text="It"
@clause syntax.clause form=declarative verb="is" modifier="cold" subject=$pronoun
@pronoun syntax.nominal head="It"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.1 nominal=$pronoun span=$span role=referent token="It"
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@state sem.resolution_state turn=$turn mention=$mention status=candidate_only candidate=$candidate
```
