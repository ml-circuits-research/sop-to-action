---
id: "syntax_to_semantics/semantic-reference/explicit-prepositional-object"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/explicit-prepositional-object"
inputOrder: ["turn","span","turn.context","focus","ask","question","of","property","pronoun"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="What is the capital of it?"
@span turn.lexical_span turn=$turn source=$pronoun field=head occurrence=1 first=5 last=5 start=23 end=25 text="it"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@of syntax.relation from=$property to=$pronoun marker="of"
@property syntax.nominal head="capital" dependent="the"
@pronoun syntax.nominal head="it"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.1 nominal=$pronoun span=$span role=referent token="it"
@site sem.reference_site turn=$turn mention=$mention governor=$of binding=prepositional_object
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@ref sem.reference turn=$turn context=$turn.context candidate=$candidate site=$site mention=$mention governor=$of binding=prepositional_object focus=$focus entity="Portugal"
@state sem.resolution_state turn=$turn mention=$mention status=bound candidate=$candidate reference=$ref
```
