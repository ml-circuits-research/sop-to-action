# smoke-04

Source: [smoke](../../../../../eval/cases/smoke/chat.md), user turn 4.

## Context

### User position 1

```sop
@x0 syntax.clause form=declarative discourse="Hi" verb="am" subject=$x1 complement=$x2
@x1 syntax.nominal head="I"
@x2 syntax.nominal head="Andrei"
@x3 syntax.coordination conjunction="and" conjunct=$x0 conjunct=$x5
@x4 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="love" subject=$x4 complement=$x6
@x6 syntax.nominal head="astronomy"
```

### User position 3

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative modifier="also" verb="like" subject=$x0 complement=$x2
@x2 syntax.nominal head="penguins"
```

### User position 5

```sop
@x0 syntax.clause form=interrogative auxiliary="Can" verb="fly" modifier="Answer" subject=$x1
@x1 syntax.nominal head="penguins"
@x2 syntax.relation marker="with" from=$x0 to=$x3
@x3 syntax.nominal dependent="a" dependent="single" head="word"
@x5 syntax.nominal head="yes"
@x6 syntax.coordination conjunction="or" conjunct=$x5 conjunct=$x7
@x7 syntax.nominal head="no"
@x4 syntax.relation from=$x3 to=$x6
```

## Request

### User position 7

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 complement=$x3 subject=$x2
@x2 syntax.nominal head="Mars"
@x3 syntax.nominal head="Answer"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal dependent="just" dependent="the" head="number"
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
