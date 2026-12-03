---
id: "syntax_to_semantics/semantic-reference/three-topics-produce-one-ambiguity-observation"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/three-topics-produce-one-ambiguity-observation"
inputOrder: ["turn","span","turn.context","focus","ask","question","property","second","third"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
@second session.focus kind=description relation=description entity="Peru" turn=3 result_id="verified"
@third session.focus kind=description relation=description entity="Japan" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="What is its capital?"
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 end=11 text="its"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal dependent="its" head="capital"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.4 nominal=$property span=$span role=possessor token="its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description
@peru sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$second entity="Peru" origin=previous_description
@japan sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$third entity="Japan" origin=previous_description
@state sem.resolution_state turn=$turn mention=$mention status=ambiguous
```
