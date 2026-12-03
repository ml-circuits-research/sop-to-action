# define-not-myth-11

Source: [define-not-myth](../../../../../eval/cases/define-not-myth/chat.md), user turn 11.

## Context

### User position 13

```sop
@x0 syntax.clause form=interrogative auxiliary="Can" verb="fly" subject=$x1
@x1 syntax.nominal head="penguins"
@x2 syntax.clause form=imperative verb="Answer" complement=$x4
@x3 syntax.nominal head="yes"
@x4 syntax.coordination conjunction="or" conjunct=$x3 conjunct=$x5
@x5 syntax.nominal head="no"
```

### User position 15

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative auxiliary="does" modifier="always" verb="mean" complement=$x0 subject=$x2
@x2 syntax.nominal head="it"
@x3 syntax.relation marker="when" from=$x1 to=$x5
@x4 syntax.nominal dependent="a" head="cat"
@x5 syntax.clause form=declarative verb="purrs" subject=$x4
@x6 syntax.clause form=imperative verb="Answer"
@x7 syntax.relation marker="in" from=$x6 to=$x8
@x8 syntax.nominal dependent="one" head="word"
```

### User position 17

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="mention" subject=$x1 complement=$x4
@x1 syntax.nominal dependent="your" head="reply"
@x2 syntax.relation marker="to" from=$x1 to=$x3
@x3 syntax.nominal head="what is a moon"
@x4 syntax.nominal dependent="a" head="werewolf"
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
```

### User position 19

```sop
@x0 syntax.clause form=imperative verb="Answer"
@x1 syntax.relation marker="in" from=$x0 to=$x2
@x2 syntax.nominal dependent="one" head="word"
@x3 syntax.clause form=interrogative verb="is" complement=$x4 complement=$x6
@x4 syntax.nominal dependent="a" head="moon"
@x5 syntax.nominal dependent="a" head="planet"
@x6 syntax.coordination conjunction="or" conjunct=$x5 conjunct=$x7
@x7 syntax.nominal dependent="a" head="satellite"
```

## Request

### User position 21

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 subject=$x2
@x2 syntax.nominal head="Mars"
@x3 syntax.clause form=fragment modifier="Just" complement=$x4
@x4 syntax.nominal dependent="the" head="number"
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
