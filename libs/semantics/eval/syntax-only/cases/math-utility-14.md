# math-utility-14

Source: [math-utility](../../../../../eval/cases/math-utility/chat.md), user turn 14.

## Context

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

### User position 21

```sop
@x0 syntax.clause form=fragment discourse="Fine"
@x1 syntax.nominal head="Half"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="400"
@x4 syntax.clause form=interrogative verb="is" modifier="right" subject=$x1 complement=$x5
@x5 syntax.nominal head="200"
```

### User position 23

```sop
@x0 syntax.nominal head="Which"
@x1 syntax.clause form=interrogative verb="is" modifier="bigger" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="18" head="percent"
@x3 syntax.relation marker="of" from=$x2 to=$x5
@x4 syntax.nominal head="250"
@x5 syntax.coordination conjunction="or" conjunct=$x4 conjunct=$x6
@x6 syntax.nominal dependent="20" head="percent"
@x7 syntax.relation marker="of" from=$x6 to=$x8
@x8 syntax.nominal head="200"
```

### User position 25

```sop
@x0 syntax.clause form=fragment discourse="And" complement=$x1
@x1 syntax.nominal dependent="30" head="percent"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="90"
@x4 syntax.relation attachment=ambiguous marker="versus" from=$x0 to=$x5
@x5 syntax.nominal dependent="25" head="percent"
@x6 syntax.relation marker="of" from=$x5 to=$x7
@x7 syntax.nominal head="100"
```

## Request

### User position 27

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative verb="keep" subject=$x0
@x3 syntax.clause form=nonfinite verb="going"
@x4 syntax.nominal head="What"
@x5 syntax.clause form=interrogative verb="'s" subject=$x4 complement=$x6
@x6 syntax.nominal dependent="7" head="times"
@x8 syntax.nominal head="8"
@x10 syntax.nominal head="minus"
@x12 syntax.nominal head="6"
@x2 syntax.relation from=$x1 to=$x3
@x7 syntax.relation from=$x6 to=$x8
@x9 syntax.relation from=$x6 to=$x10
@x11 syntax.relation from=$x10 to=$x12
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x5"
  ],
  "relationshipGroup": null
}
```
