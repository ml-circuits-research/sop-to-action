# claim-check-08

Source: [claim-check](../../../../../eval/cases/claim-check/chat.md), user turn 8.

## Context

### User position 7

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="agree" subject=$x1
@x1 syntax.nominal head="you"
@x2 syntax.relation marker="that" from=$x0 to=$x4
@x3 syntax.nominal dependent="the" head="Earth"
@x4 syntax.clause form=declarative verb="is" modifier="flat" subject=$x3
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
```

### User position 9

```sop
@x0 syntax.clause form=interrogative verb="Are" modifier="sure" subject=$x1
@x1 syntax.nominal head="you"
```

### User position 11

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="quote" subject=$x1 complement=$x2
@x1 syntax.nominal dependent="your" dependent="last" head="reply"
@x2 syntax.nominal dependent="a" head="misconception"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal head="werewolves"
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
```

### User position 13

```sop
@x0 syntax.nominal dependent="What" head="shape"
@x1 syntax.clause form=interrogative verb="is" subject=$x2
@x2 syntax.nominal dependent="the" dependent="Earth" head="Answer"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="one" head="word"
@x5 syntax.clause form=fragment complement=$x0
```

## Request

### User position 15

```sop
@x0 syntax.clause form=interrogative auxiliary="Does" verb="orbit" subject=$x1 complement=$x2
@x1 syntax.nominal dependent="the" head="sun"
@x2 syntax.nominal dependent="the" head="Earth"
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
