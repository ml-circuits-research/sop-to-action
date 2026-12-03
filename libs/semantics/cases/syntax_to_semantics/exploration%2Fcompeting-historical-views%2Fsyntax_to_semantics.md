---
id: "exploration/competing-historical-views/syntax_to_semantics"
stage: "syntax_to_semantics"
family: "input-first"
origin: "Exploration based on syntax_to_semantics/historical-witness/competing-view-cannot-resolve-possessor"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
@replacement session.focus kind=description relation=description entity="Estonia" turn=8 result_id="newer-source"
@archive session.history_view source_turn=3 current_turn=9 input=$focus
@newest session.history_view source_turn=8 current_turn=9 input=$replacement
```

## Request

```sop
@turn turn.input text="What is its capital?"
@span turn.lexical_span turn=$turn source=$property field=dependent occurrence=1 first=2 last=2 start=8 end=11 text="its"
@turn.context turn.context number=9
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal dependent="its" head="capital"
```

## Checks

### Required

```sop
@mention sem.mention turn=$turn nominal=$property span=$span role=possessor token="its"
@site sem.reference_site turn=$turn mention=$mention governor=$ask binding=possessive_role
```

### Forbidden

```sop
@unlicensed sem.reference turn=$turn
```
