# story-request-07

Source: [story-request](../../../../../eval/cases/story-request/chat.md), user turn 7.

## Context

### User position 5

```sop
@x0 syntax.clause form=imperative verb="Make" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="a" head="story"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal dependent="Roman" head="emperors"
```

### User position 7

```sop
@x0 syntax.clause form=imperative verb="Write" complement=$x1
@x1 syntax.nominal dependent="a" head="story"
@x2 syntax.relation marker="about" from=$x1 to=$x3
@x3 syntax.nominal head="Nero"
```

### User position 9

```sop
@x0 syntax.clause form=imperative verb="Tell" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="a" head="story"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal head="Venus"
```

### User position 11

```sop
@x0 syntax.nominal dependent="That" dependent="last" head="one"
@x1 syntax.clause form=declarative verb="came" modifier="closest" subject=$x0
@x2 syntax.relation marker="to" from=$x1 to=$x3
@x3 syntax.nominal dependent="a" head="story"
```

## Request

### User position 13

```sop
@x0 syntax.nominal head="Who"
@x1 syntax.clause form=interrogative verb="was" complement=$x0 subject=$x2
@x2 syntax.nominal head="Augustus"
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
