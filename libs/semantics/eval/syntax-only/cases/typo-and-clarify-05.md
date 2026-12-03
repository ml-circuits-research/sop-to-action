# typo-and-clarify-05

Source: [typo-and-clarify](../../../../../eval/cases/typo-and-clarify/chat.md), user turn 5.

## Context

### User position 1

```sop
@x0 syntax.nominal head="clishee"
@x1 syntax.clause form=fragment complement=$x0
```

### User position 3

```sop
@x0 syntax.nominal dependent="asdkjh" head="qwerty"
@x1 syntax.clause form=fragment complement=$x0
```

### User position 5

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="answer" subject=$x1 complement=$x2
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="those"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="a" head="fact"
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
```

### User position 7

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="ask" subject=$x1 complement=$x2
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="me"
@x3 syntax.nominal head="what"
@x4 syntax.nominal head="I"
@x6 syntax.clause form=declarative verb="meant" complement=$x3 subject=$x4
@x7 syntax.clause form=imperative verb="Answer" complement=$x9
@x8 syntax.nominal head="yes"
@x9 syntax.coordination conjunction="or" conjunct=$x8 conjunct=$x10
@x10 syntax.nominal head="no"
@x5 syntax.relation from=$x0 to=$x6
```

## Request

### User position 9

```sop
@x0 syntax.nominal dependent="How" head="much"
@x1 syntax.clause form=interrogative verb="is" modifier="too" subject=$x0
@x2 syntax.coordination conjunction="plus" conjunct=$x1 conjunct=$x3
@x3 syntax.clause form=imperative modifier="too" verb="Answer"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal dependent="just" dependent="the" head="number"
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
