# typo-and-clarify-10

Source: [typo-and-clarify](../../../../../eval/cases/typo-and-clarify/chat.md), user turn 10.

## Context

### User position 11

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="the" head="capital"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="Franc"
@x5 syntax.clause form=imperative verb="Answer"
@x6 syntax.relation marker="in" from=$x5 to=$x7
@x7 syntax.nominal dependent="one" head="word"
```

### User position 13

```sop
@x0 syntax.clause form=fragment modifier="really"
```

### User position 15

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="mention" subject=$x1 complement=$x5
@x1 syntax.nominal dependent="any" head="reply"
@x2 syntax.relation marker="in" from=$x1 to=$x3
@x3 syntax.nominal dependent="this" head="chat"
@x4 syntax.nominal dependent="the" head="moon"
@x5 syntax.coordination conjunction="or" conjunct=$x4 conjunct=$x6
@x6 syntax.nominal dependent="a" head="mirror"
@x7 syntax.clause form=imperative verb="Answer" complement=$x8
@x8 syntax.nominal head="yes"
@x9 syntax.coordination conjunction="or" conjunct=$x7 conjunct=$x10
@x10 syntax.clause form=fragment discourse="no"
```

### User position 17

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="20" head="%"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="50"
@x5 syntax.nominal dependent="Just" dependent="the" head="number"
@x6 syntax.clause form=fragment complement=$x5
```

## Request

### User position 19

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="20" head="%"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="85"
@x5 syntax.nominal dependent="Just" dependent="the" head="number"
@x6 syntax.clause form=fragment complement=$x5
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x1"
  ],
  "relationshipGroup": null
}
```
