# introduction-story-and-math-01

Source: [introduction-story-and-math](../../../../../eval/cases/introduction-story-and-math/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.clause form=fragment discourse="Hello"
@x1 syntax.nominal head="I"
@x2 syntax.clause form=declarative verb="'m" modifier="Juh" subject=$x1
@x3 syntax.nominal head="Who"
@x4 syntax.clause form=interrogative verb="are" complement=$x3 subject=$x5
@x5 syntax.nominal head="you"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x4"
  ],
  "relationshipGroup": null
}
```
