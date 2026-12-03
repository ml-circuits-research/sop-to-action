# qud-followup-12

Source: [qud-followup](../../../../../eval/cases/qud-followup/chat.md), user turn 12.

## Context

### User position 15

```sop
@x0 syntax.nominal dependent="Third" head="slide"
@x1 syntax.clause form=declarative verb="is" subject=$x0 complement=$x2
@x2 syntax.nominal head="Neptune"
```

### User position 17

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 complement=$x3 subject=$x2
@x2 syntax.nominal head="it"
@x3 syntax.nominal head="Answer"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal dependent="only" dependent="the" head="number"
```

### User position 19

```sop
@x0 syntax.nominal head="That"
@x1 syntax.clause form=declarative verb="is" modifier="far" modifier="more" subject=$x0
@x2 syntax.relation marker="than" from=$x1 to=$x4
@x3 syntax.nominal head="I"
@x4 syntax.clause form=declarative verb="expected" subject=$x3
@x5 syntax.clause form=interrogative modifier="How" modifier="big" verb="is" subject=$x6
@x6 syntax.nominal head="it"
@x7 syntax.relation marker="compared with" from=$x5 to=$x8
@x8 syntax.nominal head="Earth"
```

### User position 21

```sop
@x0 syntax.clause form=declarative discourse="So" verb="is" subject=$x1 complement=$x2 complement=$x3 complement=$x4
@x1 syntax.nominal dependent="the" dependent="running" head="order"
@x2 syntax.nominal head="Mercury"
@x3 syntax.nominal head="Mars"
@x4 syntax.nominal head="Neptune"
```

## Request

### User position 23

```sop
@x0 syntax.nominal dependent="A" head="colleague"
@x1 syntax.clause form=declarative verb="insists" subject=$x0 complement=$x2
@x2 syntax.nominal head="Neptune"
@x3 syntax.clause form=declarative verb="is" complement=$x4
@x4 syntax.nominal dependent="the" dependent="coldest" head="planet"
@x5 syntax.clause form=interrogative verb="Is" modifier="true" subject=$x6
@x6 syntax.nominal head="that"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x5"
  ],
  "relationshipGroup": null
}
```
