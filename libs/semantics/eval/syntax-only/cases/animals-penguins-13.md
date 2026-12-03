# animals-penguins-13

Source: [animals-penguins](../../../../../eval/cases/animals-penguins/chat.md), user turn 13.

## Context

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

### User position 19

```sop
@x0 syntax.nominal head="Ducks"
@x1 syntax.clause form=imperative modifier="still" modifier="though" verb="fly" complement=$x0
@x2 syntax.clause form=fragment auxiliary="do" negation="n't" subject=$x3
@x3 syntax.nominal head="they"
@x4 syntax.coordination conjunction="Or" conjunct=$x2 conjunct=$x5
@x5 syntax.clause form=interrogative auxiliary="have" verb="got" modifier="wrong" subject=$x6 complement=$x7
@x6 syntax.nominal head="I"
@x7 syntax.nominal head="that"
```

### User position 21

```sop
@x0 syntax.clause form=declarative discourse="So" auxiliary="can" verb="swim" subject=$x1
@x1 syntax.nominal head="ducks"
@x2 syntax.coordination conjunction="and" conjunct=$x0 conjunct=$x3
@x3 syntax.clause form=nonfinite verb="fly"
@x4 syntax.nominal head="That"
@x5 syntax.clause form=declarative verb="'s" subject=$x4 complement=$x6
@x6 syntax.nominal dependent="a" dependent="bit" head="unfair"
@x7 syntax.relation marker="on" from=$x6 to=$x8
@x8 syntax.nominal dependent="the" head="penguin"
```

### User position 23

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="makes" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="a" head="bird"
@x4 syntax.clause form=nonfinite verb="flightless"
@x5 syntax.relation marker="in" from=$x4 to=$x6
@x6 syntax.nominal dependent="the" dependent="first" head="place"
@x3 syntax.relation from=$x2 to=$x4
```

## Request

### User position 25

```sop
@x0 syntax.clause form=interrogative verb="Is" modifier="true" subject=$x1
@x1 syntax.nominal head="it"
@x2 syntax.relation marker="that" from=$x0 to=$x4
@x3 syntax.nominal dependent="some" head="birds"
@x4 syntax.clause form=declarative verb="lost" subject=$x3 complement=$x5
@x5 syntax.nominal head="flight"
@x6 syntax.relation marker="because" from=$x0 to=$x8
@x7 syntax.nominal head="there"
@x8 syntax.clause form=declarative verb="were" modifier="around" subject=$x7 complement=$x9
@x9 syntax.nominal dependent="no" head="predators"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-clause-attachment",
  "matrixClauses": [
    "x0"
  ],
  "relationshipGroup": null
}
```
