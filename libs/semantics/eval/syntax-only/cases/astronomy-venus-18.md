# astronomy-venus-18

Source: [astronomy-venus](../../../../../eval/cases/astronomy-venus/chat.md), user turn 18.

## Context

### User position 27

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="are" complement=$x0 subject=$x2
@x2 syntax.nominal head="comets"
@x4 syntax.clause form=nonfinite verb="made"
@x5 syntax.relation marker="of" from=$x4 to=$x6
@x6 syntax.nominal head="really"
@x3 syntax.relation from=$x2 to=$x4
```

### User position 29

```sop
@x0 syntax.nominal head="Somebody"
@x1 syntax.clause form=declarative modifier="once" verb="told" subject=$x0 complement=$x2
@x2 syntax.nominal head="me"
@x3 syntax.nominal dependent="a" head="comet"
@x5 syntax.clause form=declarative verb="is" modifier="mostly" subject=$x3 complement=$x6
@x6 syntax.nominal head="rock"
@x7 syntax.nominal head="That"
@x8 syntax.clause form=declarative verb="sounds" modifier="wrong" subject=$x7
@x4 syntax.relation from=$x1 to=$x5
```

### User position 31

```sop
@x0 syntax.clause form=interrogative auxiliary="Can" verb="circle" modifier="back" subject=$x1
@x1 syntax.nominal head="I"
@x2 syntax.relation marker="to" from=$x0 to=$x3
@x3 syntax.nominal head="Venus"
@x4 syntax.relation marker="for" from=$x0 to=$x5
@x5 syntax.nominal dependent="a" head="second"
@x6 syntax.nominal head="I"
@x7 syntax.clause form=declarative verb="want" subject=$x6
@x8 syntax.relation marker="to" from=$x7 to=$x9
@x9 syntax.clause form=nonfinite verb="write" modifier="down" modifier="properly" complement=$x10
@x10 syntax.nominal dependent="the" head="numbers"
```

### User position 33

```sop
@x0 syntax.clause form=declarative modifier="Just" auxiliary="'ve" verb="got" subject=$x3 complement=$x4
@x1 syntax.relation marker="to" from=$x0 to=$x2
@x2 syntax.clause form=nonfinite verb="be" modifier="sure"
@x3 syntax.nominal head="I"
@x4 syntax.nominal head="it"
@x5 syntax.nominal dependent="the" head="day"
@x6 syntax.clause form=declarative modifier="there" modifier="really" modifier="longer" verb="is" subject=$x5
@x7 syntax.relation marker="than" from=$x6 to=$x8
@x8 syntax.nominal dependent="the" head="year"
```

## Request

### User position 35

```sop
@x0 syntax.clause form=interrogative auxiliary="Does" verb="last" modifier="longer" subject=$x1
@x1 syntax.nominal dependent="a" dependent="single" head="day"
@x2 syntax.relation marker="on" from=$x1 to=$x3
@x3 syntax.nominal head="Venus"
@x4 syntax.relation marker="than" from=$x0 to=$x5
@x5 syntax.nominal dependent="its" head="year"
@x6 syntax.clause form=imperative verb="Answer"
@x7 syntax.relation marker="with" from=$x6 to=$x8
@x8 syntax.nominal dependent="one" head="word"
@x10 syntax.nominal head="yes"
@x11 syntax.coordination conjunction="or" conjunct=$x10 conjunct=$x12
@x12 syntax.nominal head="no"
@x9 syntax.relation from=$x8 to=$x11
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "multiple-matrices",
  "matrixClauses": [
    "x0",
    "x6"
  ],
  "relationshipGroup": "relationship_unresolved"
}
```
