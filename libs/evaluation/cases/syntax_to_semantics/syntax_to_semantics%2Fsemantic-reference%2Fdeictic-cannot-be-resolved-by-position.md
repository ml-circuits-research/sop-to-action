---
id: "syntax_to_semantics/semantic-reference/deictic-cannot-be-resolved-by-position"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/deictic-cannot-be-resolved-by-position"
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
@turn turn.input text="What is this capital?"
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 end=12 text="this"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal dependent="this" head="capital"
```

## Result

### Variant 1

```sop
@mention sem.mention turn=$turn form=$sem.forms.6 nominal=$property span=$span role=deictic token="this"
@state sem.resolution_state turn=$turn mention=$mention status=unassessed
```
