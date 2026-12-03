# story-request-16

Source: [story-request](../../../../../eval/cases/story-request/chat.md), user turn 16.

## Context

### User position 23

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 subject=$x2
@x2 syntax.nominal head="Jupiter"
@x3 syntax.clause form=fragment modifier="Just" complement=$x4
@x4 syntax.nominal dependent="the" head="number"
```

### User position 25

```sop
@x0 syntax.clause form=fragment modifier="Good"
@x1 syntax.clause form=interrogative modifier="Back" verb="was" subject=$x4 complement=$x5
@x2 syntax.relation marker="to" from=$x1 to=$x3
@x3 syntax.nominal dependent="my" head="Romans"
@x4 syntax.nominal head="who"
@x5 syntax.nominal head="Nero"
```

### User position 27

```sop
@x0 syntax.nominal head="That"
@x1 syntax.clause form=declarative verb="helps" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="the" head="chapter"
@x3 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="'m" modifier="stuck" subject=$x3
@x6 syntax.relation marker="on" from=$x5 to=$x2
@x4 syntax.relation from=$x2 to=$x5
```

### User position 29

```sop
@x0 syntax.nominal dependent="One" dependent="last" head="thing"
@x1 syntax.relation marker="before" from=$x6 to=$x3
@x2 syntax.nominal head="I"
@x3 syntax.clause form=declarative verb="go" modifier="back" subject=$x2
@x4 syntax.relation marker="to" from=$x3 to=$x5
@x5 syntax.clause form=nonfinite verb="writing" complement=$x0
@x6 syntax.clause form=fragment
```

## Request

### User position 31

```sop
@x0 syntax.clause form=interrogative auxiliary="Can" verb="write" subject=$x1 complement=$x2
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="stories"
@x4 syntax.clause form=imperative verb="Answer"
@x5 syntax.relation marker="with" from=$x4 to=$x6
@x6 syntax.nominal dependent="a" dependent="single" head="word"
@x8 syntax.nominal head="yes"
@x9 syntax.coordination conjunction="or" conjunct=$x8 conjunct=$x10
@x10 syntax.nominal head="no"
@x3 syntax.relation from=$x0 to=$x4
@x7 syntax.relation from=$x6 to=$x9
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
