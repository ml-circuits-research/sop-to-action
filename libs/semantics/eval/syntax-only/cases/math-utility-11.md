# math-utility-11

Source: [math-utility](../../../../../eval/cases/math-utility/chat.md), user turn 11.

## Context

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

### User position 15

```sop
@x0 syntax.clause form=interrogative modifier="Roughly" verb="is" subject=$x2
@x1 syntax.nominal dependent="how" dependent="many" head="kilometres"
@x2 syntax.nominal dependent="a" head="marathon"
@x3 syntax.relation from=$x0 to=$x1
```

### User position 17

```sop
@x0 syntax.clause form=interrogative discourse="And" modifier="how" modifier="far" verb="is" subject=$x8
@x1 syntax.relation marker="if" from=$x0 to=$x3
@x2 syntax.nominal head="I"
@x3 syntax.clause form=declarative verb="run" subject=$x2 complement=$x4 complement=$x5
@x4 syntax.nominal dependent="5" head="km"
@x5 syntax.nominal dependent="three" head="times"
@x7 syntax.nominal dependent="a" head="week"
@x8 syntax.nominal head="that"
@x9 syntax.relation marker="in" from=$x0 to=$x10
@x10 syntax.nominal dependent="a" head="month"
@x6 syntax.relation from=$x5 to=$x7
```

### User position 19

```sop
@x0 syntax.nominal head="That"
@x1 syntax.clause form=declarative verb="'s" modifier="more" subject=$x0
@x2 syntax.relation marker="than" from=$x1 to=$x4
@x3 syntax.nominal head="I"
@x4 syntax.clause form=declarative verb="expected" subject=$x3
@x5 syntax.clause form=interrogative auxiliary="Should" verb="be" modifier="worried" subject=$x6
@x6 syntax.nominal head="I"
@x7 syntax.relation marker="about" from=$x5 to=$x8
@x8 syntax.nominal dependent="my" head="knees"
```

## Request

### User position 21

```sop
@x0 syntax.clause form=fragment discourse="Fine"
@x1 syntax.nominal head="Half"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="400"
@x4 syntax.clause form=interrogative verb="is" modifier="right" subject=$x1 complement=$x5
@x5 syntax.nominal head="200"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x4"
  ],
  "relationshipGroup": null
}
```
