# animals-penguins-09

Source: [animals-penguins](../../../../../eval/cases/animals-penguins/chat.md), user turn 9.

## Context

### User position 9

```sop
@x0 syntax.clause form=fragment auxiliary="Do" complement=$x2
@x1 syntax.nominal dependent="all" dependent="penguins" head="swim"
@x2 syntax.coordination conjunction="or" conjunct=$x1 conjunct=$x3
@x3 syntax.nominal dependent="only" dependent="some" head="species"
```

### User position 11

```sop
@x0 syntax.nominal head="He"
@x1 syntax.clause form=declarative verb="asked" subject=$x0
@x2 syntax.relation marker="whether" from=$x1 to=$x4
@x3 syntax.nominal head="penguins"
@x4 syntax.clause form=declarative verb="live" subject=$x3
@x5 syntax.relation marker="at" from=$x4 to=$x6
@x6 syntax.nominal dependent="the" dependent="North" head="Pole"
@x7 syntax.nominal head="What"
@x8 syntax.clause form=interrogative auxiliary="do" verb="tell" complement=$x7 complement=$x10 subject=$x9
@x9 syntax.nominal head="I"
@x10 syntax.nominal head="him"
```

### User position 13

```sop
@x0 syntax.nominal head="What"
@x1 syntax.relation marker="about" from=$x3 to=$x2
@x2 syntax.nominal head="ostriches"
@x4 syntax.nominal dependent="the" dependent="other" dependent="famous" dependent="flightless" head="bird"
@x5 syntax.clause form=fragment modifier="right" complement=$x4
@x3 syntax.clause form=fragment complement=$x0
```

### User position 15

```sop
@x0 syntax.clause form=interrogative auxiliary="Do" verb="run" modifier="fast" subject=$x1
@x1 syntax.nominal head="ostriches"
```

## Request

### User position 17

```sop
@x0 syntax.clause form=interrogative discourse="And" auxiliary="do" verb="bury" subject=$x1 complement=$x2
@x1 syntax.nominal head="they"
@x2 syntax.nominal dependent="their" head="heads"
@x3 syntax.relation attachment=ambiguous marker="in" from=$x0 to=$x4
@x4 syntax.nominal dependent="the" head="sand"
@x5 syntax.coordination conjunction="or" conjunct=$x0 conjunct=$x6
@x6 syntax.clause form=interrogative verb="is" subject=$x7 complement=$x8
@x7 syntax.nominal head="that"
@x8 syntax.nominal dependent="a" head="myth"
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
