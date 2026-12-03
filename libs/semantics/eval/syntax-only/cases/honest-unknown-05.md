# honest-unknown-05

Source: [honest-unknown](../../../../../eval/cases/honest-unknown/chat.md), user turn 5.

## Context

### User position 1

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative auxiliary="'m" verb="writing" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="a" dependent="fantasy" head="novel"
@x3 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x5
@x4 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="want" subject=$x4
@x6 syntax.relation marker="to" from=$x5 to=$x7
@x7 syntax.clause form=nonfinite verb="check"
@x9 syntax.clause form=declarative modifier="how" modifier="much" modifier="actually" verb="know" subject=$x10
@x10 syntax.nominal head="you"
@x8 syntax.relation from=$x7 to=$x9
```

### User position 3

```sop
@x0 syntax.clause form=interrogative auxiliary="Have" verb="heard" subject=$x1
@x1 syntax.nominal head="you"
@x2 syntax.relation marker="of" from=$x0 to=$x3
@x3 syntax.nominal dependent="the" dependent="Vorland" head="Basin"
@x4 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="'m" modifier="fairly" modifier="sure" subject=$x4
@x6 syntax.nominal head="it"
@x8 syntax.clause form=declarative verb="'s" subject=$x6 complement=$x9
@x9 syntax.nominal dependent="a" dependent="real" head="place"
@x7 syntax.relation from=$x5 to=$x8
```

### User position 5

```sop
@x0 syntax.clause form=fragment discourse="Okay" complement=$x1
@x1 syntax.nominal dependent="honest" head="start"
@x2 syntax.nominal head="What"
@x3 syntax.relation marker="about" from=$x9 to=$x4
@x4 syntax.nominal dependent="the" head="town"
@x5 syntax.relation marker="of" from=$x4 to=$x6
@x6 syntax.nominal head="Merrowgate"
@x7 syntax.relation marker="in" from=$x6 to=$x8
@x8 syntax.nominal head="Somerset"
@x9 syntax.clause form=fragment complement=$x2
```

### User position 7

```sop
@x0 syntax.clause form=fragment discourse="Hmm"
@x1 syntax.clause form=fragment discourse="And" modifier="somewhere" complement=$x2
@x2 syntax.nominal dependent="Mount" head="Veleth"
@x3 syntax.relation marker="in" from=$x1 to=$x4
@x4 syntax.nominal dependent="the" dependent="eastern" head="Alps"
```

## Request

### User position 9

```sop
@x0 syntax.nominal head="You"
@x1 syntax.clause form=declarative auxiliary="'re" verb="being" modifier="careful" subject=$x0
@x2 syntax.nominal head="which"
@x3 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="like" complement=$x2 subject=$x3
@x6 syntax.clause form=interrogative auxiliary="Do" verb="know" subject=$x7 complement=$x8
@x7 syntax.nominal head="you"
@x8 syntax.nominal dependent="the" dependent="lost" head="novel"
@x10 syntax.nominal head="The Glass Meridian"
@x4 syntax.relation from=$x1 to=$x5
@x9 syntax.relation from=$x8 to=$x10
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x6"
  ],
  "relationshipGroup": null
}
```
