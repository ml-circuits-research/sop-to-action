# math-utility-07

Source: [math-utility](../../../../../eval/cases/math-utility/chat.md), user turn 7.

## Context

### User position 5

```sop
@x0 syntax.clause form=declarative discourse="Good" verb="goes" subject=$x1
@x1 syntax.nominal head="that"
@x2 syntax.relation marker="in" from=$x0 to=$x3
@x3 syntax.nominal dependent="the" head="budget"
@x4 syntax.clause form=fragment discourse="Now" complement=$x5
@x5 syntax.nominal dependent="the" head="equipment"
@x6 syntax.nominal head="what"
@x7 syntax.clause form=interrogative verb="is" complement=$x6 subject=$x9
@x8 syntax.nominal head="12"
@x9 syntax.coordination conjunction="+" conjunct=$x8 conjunct=$x10
@x10 syntax.nominal head="8)*3-4"
```

### User position 7

```sop
@x0 syntax.clause form=declarative discourse="Sorry" verb="was" modifier="random" subject=$x1
@x1 syntax.nominal dependent="that" head="one"
@x2 syntax.nominal dependent="a" head="friend"
@x3 syntax.clause form=declarative verb="sent" subject=$x2 complement=$x4
@x4 syntax.nominal head="it"
@x5 syntax.relation marker="as" from=$x3 to=$x6
@x6 syntax.nominal dependent="a" head="puzzle"
```

### User position 9

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative auxiliary="was" verb="told" subject=$x0
@x2 syntax.nominal dependent="the" head="drive"
@x4 syntax.clause form=declarative verb="is" subject=$x2 complement=$x5
@x5 syntax.nominal dependent="100" head="kilometres"
@x6 syntax.clause form=interrogative modifier="Roughly" verb="is" complement=$x7 subject=$x8
@x7 syntax.nominal dependent="how" dependent="many" head="miles"
@x8 syntax.nominal head="that"
@x3 syntax.relation from=$x1 to=$x4
```

### User position 11

```sop
@x0 syntax.clause form=interrogative verb="Is" modifier="exact" modifier="rounded" discourse="or" subject=$x1 complement=$x2
@x1 syntax.nominal head="that"
@x2 syntax.nominal head="conversion"
```

## Request

### User position 13

```sop
@x1 syntax.relation marker="to" from=$x0 to=$x2
@x2 syntax.clause form=nonfinite verb="money"
@x3 syntax.relation marker="if" from=$x0 to=$x7
@x4 syntax.nominal dependent="the" head="total"
@x5 syntax.clause form=declarative verb="is" subject=$x4 complement=$x6
@x0 syntax.clause form=interrogative modifier="Back" modifier="how" modifier="much" verb="is" subject=$x12
@x6 syntax.nominal head="400"
@x7 syntax.coordination conjunction="and" conjunct=$x5 conjunct=$x9
@x8 syntax.nominal dependent="15" head="percent"
@x9 syntax.clause form=declarative verb="goes" subject=$x8
@x10 syntax.relation marker="on" from=$x9 to=$x11
@x11 syntax.nominal head="food"
@x12 syntax.nominal head="food"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-clause-attachment",
  "matrixClauses": [
    "x0"
  ],
  "relationshipGroup": null
}
```
