---
id: "syntax_to_semantics/historical-witness/new-selected-description-replaces-older-entity"
stage: "syntax_to_semantics"
family: "historical-witness"
origin: "authored historical witness boundary case"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
@replacement session.focus kind=description relation=description entity="Estonia" turn=8 result_id="newer-source"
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

## Result

### Required

```sop
@wanted sem.reference turn=$turn context=$turn.context focus=$replacement entity="Estonia" binding=possessive_role governor=$ask
```

### Forbidden

```sop
@wrong sem.reference focus=$focus
```
