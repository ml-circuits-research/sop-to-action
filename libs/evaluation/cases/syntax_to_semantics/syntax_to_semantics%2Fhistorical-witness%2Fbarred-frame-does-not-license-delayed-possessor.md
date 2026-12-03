---
id: "syntax_to_semantics/historical-witness/barred-frame-does-not-license-delayed-possessor"
stage: "syntax_to_semantics"
family: "historical-witness"
origin: "authored historical witness boundary case"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
@closed session.history_boundary turn=3 source_id="incompatible-turn"
@archive session.history_view source_turn=3 current_turn=9 input=$focus input=$closed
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
@wanted sem.mention turn=$turn nominal=$property span=$span role=possessor token="its"
```

### Forbidden

```sop
@wrong sem.reference focus=$focus
```
