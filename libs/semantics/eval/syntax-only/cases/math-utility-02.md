# math-utility-02

Source: [math-utility](../../../../../eval/cases/math-utility/chat.md), user turn 2.

## Context

### User position 1

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative auxiliary="'m" verb="planning" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="a" dependent="small" dependent="workshop" head="budget"
@x3 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x5
@x4 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="need" subject=$x4 complement=$x6
@x6 syntax.nominal dependent="a" head="hand"
@x7 syntax.relation marker="with" from=$x6 to=$x8
@x8 syntax.nominal dependent="the" head="numbers"
```

## Request

### User position 3

```sop
@x0 syntax.relation marker="If" from=$x12 to=$x4
@x1 syntax.nominal dependent="the" head="venue"
@x2 syntax.clause form=declarative verb="costs" subject=$x1 complement=$x3
@x3 syntax.nominal dependent="250" head="euros"
@x4 syntax.coordination conjunction="and" conjunct=$x2 conjunct=$x6
@x5 syntax.nominal head="I"
@x6 syntax.clause form=declarative verb="want" subject=$x5
@x7 syntax.relation marker="to" from=$x6 to=$x8
@x8 syntax.clause form=nonfinite verb="tip" complement=$x9
@x9 syntax.nominal dependent="the" dependent="staff" dependent="18" head="percent"
@x10 syntax.relation marker="of" from=$x9 to=$x11
@x11 syntax.nominal head="that"
@x12 syntax.clause form=interrogative modifier="how" modifier="much" verb="is" subject=$x13
@x13 syntax.nominal head="that"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x12"
  ],
  "relationshipGroup": null
}
```
