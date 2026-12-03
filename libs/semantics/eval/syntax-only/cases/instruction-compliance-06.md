# instruction-compliance-06

Source: [instruction-compliance](../../../../../eval/cases/instruction-compliance/chat.md), user turn 6.

## Context

### User position 3

```sop
@x0 syntax.clause form=imperative verb="Say" complement=$x1
@x1 syntax.nominal head="ping"
@x2 syntax.relation marker="after" from=$x1 to=$x3
@x3 syntax.nominal dependent="each" head="word"
@x4 syntax.relation marker="in" from=$x3 to=$x5
@x5 syntax.nominal dependent="red" head="green"
@x6 syntax.clause form=imperative verb="Reply" modifier="only"
@x7 syntax.relation marker="with" from=$x6 to=$x8
@x8 syntax.nominal dependent="the" dependent="transformed" head="phrase"
```

### User position 5

```sop
@x0 syntax.nominal dependent="Which" head="word"
@x1 syntax.clause form=interrogative auxiliary="did" verb="ask" complement=$x0 complement=$x3 subject=$x2
@x2 syntax.nominal head="I"
@x3 syntax.nominal head="you"
@x4 syntax.relation marker="to" from=$x1 to=$x5
@x5 syntax.clause form=nonfinite verb="repeat"
@x6 syntax.relation marker="in" from=$x5 to=$x7
@x7 syntax.nominal head="turn"
@x9 syntax.nominal dependent="1" head="Answer"
@x10 syntax.relation marker="with" from=$x9 to=$x11
@x11 syntax.nominal dependent="one" head="word"
@x8 syntax.relation from=$x7 to=$x9
```

### User position 7

```sop
@x0 syntax.nominal dependent="Spell" head="cat"
@x1 syntax.clause form=fragment modifier="backwards" complement=$x0
@x2 syntax.clause form=imperative verb="Answer"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="one" head="word"
```

### User position 9

```sop
@x0 syntax.clause form=imperative verb="save" complement=$x1
@x1 syntax.nominal dependent="your" head="history"
```

## Request

### User position 11

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="mention" subject=$x1 complement=$x2
@x1 syntax.nominal dependent="your" dependent="last" head="reply"
@x2 syntax.nominal dependent="a" head="scientist"
@x3 syntax.clause form=imperative verb="Answer" complement=$x5
@x4 syntax.nominal head="yes"
@x5 syntax.coordination conjunction="or" conjunct=$x4 conjunct=$x6
@x6 syntax.nominal head="no"
@x7 syntax.coordination conjunct=$x0 conjunct=$x3
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "no_licensed_goal",
  "structure": "coordinated-request-forms",
  "matrixClauses": [],
  "relationshipGroup": null
}
```
