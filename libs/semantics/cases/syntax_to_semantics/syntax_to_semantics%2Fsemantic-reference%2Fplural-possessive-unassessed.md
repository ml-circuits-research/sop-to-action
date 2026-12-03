---
id: "syntax_to_semantics/semantic-reference/plural-possessive-unassessed"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/plural-possessive-unassessed"
inputOrder: ["turn","span","turn.context","focus","ask","question","property"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="What is their capital?"
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 end=13 text="their"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal dependent="their" head="capital"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.5 nominal=$property span=$span role=possessor token="their"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
@state sem.resolution_state turn=$turn mention=$mention status=unassessed
```
