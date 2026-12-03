# qud-followup-06

Source: [qud-followup](../../../../../eval/cases/qud-followup/chat.md), user turn 6.

## Context

### User position 3

```sop
@x0 syntax.nominal dependent="First" head="slide"
@x1 syntax.clause form=declarative verb="is" subject=$x0 complement=$x2
@x2 syntax.nominal head="Mercury"
@x3 syntax.nominal head="What"
@x4 syntax.clause form=interrogative verb="'s" complement=$x3 subject=$x5
@x5 syntax.nominal head="it"
@x7 syntax.clause form=nonfinite verb="like" subject=$x5
@x6 syntax.relation from=$x4 to=$x7
```

### User position 5

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 complement=$x3 subject=$x2
@x2 syntax.nominal head="it"
@x3 syntax.nominal head="Answer"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal dependent="only" dependent="the" head="number"
```

### User position 7

```sop
@x0 syntax.clause form=interrogative discourse="And" modifier="how" modifier="big" verb="is" subject=$x1
@x1 syntax.nominal head="it"
@x3 syntax.clause form=nonfinite verb="compared"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal head="Earth"
@x2 syntax.relation from=$x0 to=$x3
```

### User position 9

```sop
@x0 syntax.nominal dependent="Next" head="slide"
@x2 syntax.nominal head="Mars"
@x1 syntax.relation from=$x0 to=$x2
@x3 syntax.clause form=fragment complement=$x0
```

## Request

### User position 11

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 complement=$x3 subject=$x2
@x2 syntax.nominal head="it"
@x3 syntax.nominal head="Answer"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal dependent="only" dependent="the" head="number"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "single-interrogative",
  "matrixClauses": [
    "x1"
  ],
  "relationshipGroup": null
}
```
